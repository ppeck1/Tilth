import type { Garden } from './types.ts'
import type { RecordEvent } from './journal.ts'

export const topics = [
  {
    id: 'seeds',
    neighbor: 'Ruth',
    question: 'Where can I find seeds?',
    reply:
      'My first radishes came from the swap box. Look in the shed if you’re out of plants and seeds.',
  },
  {
    id: 'orders',
    neighbor: 'Ruth',
    question: 'How do I time a delivery?',
    reply:
      'Use the computer inside the yellow door. Seeds arrive tomorrow. You can pick a later day for starts and check the date on your calendar.',
  },
  {
    id: 'rain',
    neighbor: 'Sam',
    question: 'Did I water yesterday?',
    reply:
      'Check the plot’s water meter. It keeps a week of watering records. In a garden with weather, rain counts when the day ends.',
  },
  {
    id: 'marks',
    neighbor: 'Sam',
    question: 'What’s that mark on a leaf?',
    reply:
      'Try the magnifying glass. Compare the marks with lookalikes in the field guide and log what you see. A spot alone won’t identify the cause.',
  },
] as const
export type TopicId = (typeof topics)[number]['id']

export function message(g: Garden, id: TopicId, record: RecordEvent) {
  const chat = topics.find((t) => t.id === id)
  if (!chat) throw new Error('Choose a listed question.')
  if (g.commands.some((c) => c.type === 'message' && c.topic === id))
    throw new Error('That reply is already on your phone.')
  record(
    'message',
    `You asked ${chat.neighbor}, “${chat.question}” ${chat.neighbor} replied, “${chat.reply}”`,
  )
}
