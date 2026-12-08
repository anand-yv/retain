package com.retain.sync;

import com.retain.auth.CurrentUser;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sync")
class SyncController {

    record Change(
            @NotNull @Pattern(regexp = "subjects|topics|reviews|plans|settings|attachments", message = "Unknown record kind") String kind,
            @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{1,64}", message = "Invalid record id") String id,
            @Positive(message = "updatedAt must be positive") long updatedAt,
            boolean deleted,
            @NotNull JsonNode data) {
    }

    record PushRequest(@NotNull @Size(max = 500, message = "Too many changes in one request") List<@Valid Change> changes) {
    }

    private final SyncService sync;

    SyncController(SyncService sync) {
        this.sync = sync;
    }

    @PostMapping("/push")
    Map<String, Integer> push(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody PushRequest body) {
        return Map.of("accepted", sync.push(user.id(), body.changes()));
    }

    @GetMapping("/pull")
    SyncService.PullResult pull(@AuthenticationPrincipal CurrentUser user,
                                @RequestParam(defaultValue = "0") long since,
                                @RequestParam(defaultValue = "500") int limit) {
        return sync.pull(user.id(), since, limit);
    }
}
