package com.retain.sync;

import com.retain.web.ApiException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class SyncService {
    private static final int MAX_DOC_CHARS = 200_000;
    /** Tolerate small device clock skew, but never let a wrong clock freeze a record in the future. */
    private static final long MAX_FUTURE_MS = 5 * 60_000L;

    record Out(String kind, String id, long updatedAt, boolean deleted, JsonNode data, long seq) {
    }

    record PullResult(List<Out> changes, long cursor, boolean hasMore) {
    }

    private final JdbcClient jdbc;
    private final ObjectMapper json;

    SyncService(JdbcClient jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /** Last-write-wins per record: an incoming change only applies if it is newer than what is stored. */
    @Transactional
    int push(UUID userId, List<SyncController.Change> changes) {
        long limit = System.currentTimeMillis() + MAX_FUTURE_MS;
        int accepted = 0;
        for (var c : changes) {
            if (!c.data().isObject()) throw new ApiException(HttpStatus.BAD_REQUEST, "Record data must be an object");
            String doc = c.data().toString();
            if (doc.length() > MAX_DOC_CHARS) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "A record is too large");
            int n = jdbc.sql("""
                    INSERT INTO records (user_id, kind, id, data, updated_at, deleted)
                    VALUES (:u, :k, :id, CAST(:d AS jsonb), :t, :del)
                    ON CONFLICT (user_id, kind, id) DO UPDATE
                      SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at, deleted = EXCLUDED.deleted,
                          seq = nextval('sync_seq')
                      WHERE EXCLUDED.updated_at > records.updated_at
                    """)
                    .param("u", userId).param("k", c.kind()).param("id", c.id()).param("d", doc)
                    .param("t", Math.min(c.updatedAt(), limit)).param("del", c.deleted()).update();
            accepted += n;
        }
        return accepted;
    }

    @Transactional(readOnly = true)
    PullResult pull(UUID userId, long since, int limit) {
        int page = Math.max(1, Math.min(limit, 1000));
        List<Out> rows = new ArrayList<>(jdbc.sql("""
                SELECT kind, id, data::text AS data, updated_at, deleted, seq FROM records
                WHERE user_id = :u AND seq > :s ORDER BY seq LIMIT :n
                """).param("u", userId).param("s", since).param("n", page + 1)
                .query((rs, i) -> new Out(rs.getString("kind"), rs.getString("id"), rs.getLong("updated_at"),
                        rs.getBoolean("deleted"), parse(rs.getString("data")), rs.getLong("seq")))
                .list());
        boolean more = rows.size() > page;
        if (more) rows.remove(rows.size() - 1);
        long cursor = rows.isEmpty() ? since : rows.get(rows.size() - 1).seq();
        return new PullResult(rows, cursor, more);
    }

    private JsonNode parse(String s) {
        try {
            return json.readTree(s);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Corrupt JSON in records table", e);
        }
    }
}
