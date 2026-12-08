import { db } from './db'
import { notifyLocalChange } from './events'
import { newId } from '@/lib/id'
import { addDaysTo, today, type DayStr } from '@/lib/dates'
import { applyReview, initSchedule, type Scheduler } from '@/domain/scheduler'
import { DEFAULT_INTERVALS, type Rating, type Review, type Subject, type Topic } from '@/domain/types'

/** Small deterministic PRNG so the sample set looks the same every time. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const SAMPLE: { subject: string; color: string; topics: [string, string, string[]][] }[] = [
  {
    subject: 'Biology',
    color: 'violet',
    topics: [
      ['Cell structure', 'Organelles and what each one does: nucleus, mitochondria, ER, Golgi.', ['cells', 'basics']],
      ['Photosynthesis', 'Light reactions in the thylakoid, Calvin cycle in the stroma.', ['plants', 'energy']],
      ['Mendelian genetics', 'Dominant and recessive alleles, Punnett squares, test crosses.', ['genetics']],
      ['Krebs cycle', 'Acetyl-CoA enters; produces NADH, FADH2 and ATP.', ['energy', 'metabolism']],
    ],
  },
  {
    subject: 'World History',
    color: 'amber',
    topics: [
      ['Causes of World War I', 'Alliances, militarism, imperialism, nationalism; the assassination in Sarajevo.', ['war', '20th-century']],
      ['The French Revolution', 'Estates-General to the Directory; key phases and figures.', ['revolution']],
      ['The Silk Road', 'Trade routes linking China, Central Asia and Europe; spread of ideas.', ['trade']],
    ],
  },
  {
    subject: 'Spanish',
    color: 'rose',
    topics: [
      ['Preterite vs imperfect', 'Preterite for completed actions, imperfect for habits and background.', ['grammar']],
      ['Common irregular verbs', 'ser, estar, ir, tener, hacer — present tense conjugations.', ['grammar', 'verbs']],
      ['Food vocabulary', 'Frutas, verduras, carnes y bebidas.', ['vocab']],
      ['Subjunctive triggers', 'Wishes, doubt, emotion and impersonal expressions.', ['grammar']],
    ],
  },
]

/** Generates realistic history by actually running the scheduler day by day. */
export async function loadSampleData(scheduler: Scheduler, method: 'fsrs' | 'fixed' = 'fsrs') {
  const rand = rng(42)
  const t0 = today()
  const subjects: Subject[] = []
  const topics: Topic[] = []
  const reviews: Review[] = []
  let order = 0
  for (const [groupIndex, group] of SAMPLE.entries()) {
    const subject: Subject = {
      id: newId(), name: group.subject, color: group.color, createdAt: Date.now() + order++,
      updatedAt: Date.now(), deletedAt: null, dirty: 1,
    }
    subjects.push(subject)
    for (const [topicIndex, [title, description, tags]] of group.topics.entries()) {
      const studiedOn: DayStr = addDaysTo(t0, -Math.floor(rand() * 60) - 3)
      const intervals = DEFAULT_INTERVALS
      let topic: Topic = {
        id: newId(), subjectId: subject.id, parentId: null, title, description, tags, studiedOn, method, intervals,
        ...initSchedule(method, studiedOn, intervals, scheduler),
        archived: false, createdAt: Date.now() + order++, updatedAt: Date.now(), deletedAt: null, dirty: 1,
      }
      // Replay: review on the due day (sometimes a day or two late) while that day is not in the future.
      while (topic.dueOn && topic.dueOn <= t0) {
        const late = rand() < 0.3 ? 1 + Math.floor(rand() * 2) : 0
        const on = addDaysTo(topic.dueOn, late)
        if (on > t0) break
        const roll = rand()
        const rating: Rating = roll < 0.1 ? 1 : roll < 0.3 ? 2 : roll < 0.85 ? 3 : 4
        const at = new Date(`${on}T${String(8 + Math.floor(rand() * 12)).padStart(2, '0')}:15:00`)
        const out = applyReview(topic, rating, scheduler, at)
        reviews.push({
          id: newId(), topicId: topic.id, at: at.getTime(), on, rating, method, scheduledOn: topic.dueOn,
          nextDueOn: out.dueOn, updatedAt: Date.now(), deletedAt: null, dirty: 1,
        })
        topic = { ...topic, dueOn: out.dueOn, step: out.step, card: out.card }
      }
      // Leave the first topic of each subject waiting (due today, or one day overdue) so a fresh demo
      // always has something to revise.
      if (topicIndex === 0 && topic.dueOn && topic.dueOn > t0) topic = { ...topic, dueOn: addDaysTo(t0, groupIndex === 1 ? -1 : 0) }
      topics.push(topic)
    }
  }
  const d = db()
  await d.transaction('rw', d.subjects, d.topics, d.reviews, async () => {
    await d.subjects.bulkAdd(subjects)
    await d.topics.bulkAdd(topics)
    await d.reviews.bulkAdd(reviews)
  })
  notifyLocalChange()
  return { subjects: subjects.length, topics: topics.length, reviews: reviews.length }
}
