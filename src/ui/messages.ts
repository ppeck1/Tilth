import { topics, type Garden } from '../core/index.ts'
import { defaultLook } from '../core/look.ts'
import { drawGardener } from '../art/index.ts'
import { button, safe, when, type Actions, type Play } from './controls.ts'

type Contact = (typeof topics)[number]['neighbor']
const contacts = [...new Set(topics.map((t) => t.neighbor))]
const greetings: Record<Contact, string> = {
  Ruth: 'Need help getting seeds?',
  Sam: 'How are the leaves today?',
}
const portrait = (name: Contact) =>
  `<canvas width="30" height="30" data-contact="${name}" aria-hidden="true"></canvas>`

// The saved topic IDs remain the source of truth for the conversation and its order.
export function messageInbox(refresh: () => void) {
  let contact: Contact | undefined
  function list() {
    contact = undefined
  }

  function body(g: Garden, actions: Actions, play: Play, updated: (g: Garden) => void) {
    const dates = new Map(g.journal.filter((e) => e.type === 'message').map((e) => [e.commandId, e.day]))
    const sent = g.commands.flatMap((c, index) => {
      if (c.type !== 'message') return []
      const topic = topics.find((t) => t.id === c.topic)
      return topic ? [{ topic, day: dates.get(c.id), index }] : []
    })
    if (!contact) {
      const chats = contacts
        .map((name, i) => {
          const key = 'phone-contact-' + i
          actions[key] = () => {
            contact = name
            refresh()
          }
          const last = sent.filter((m) => m.topic.neighbor === name).at(-1)
          return {
            index: last?.index ?? -1,
            body: `<button type="button" data-do="${key}">
          ${portrait(name)}
          <span><b>${name}</b><small>${safe(last?.topic.reply ?? greetings[name])}</small></span>
          <span aria-hidden="true">›</span>
        </button>`,
          }
        })
        .sort((a, b) => b.index - a.index)
      return `<h3>Messages</h3><h4>Active chats</h4>
        <div class="phone-chats">${chats.map((c) => c.body).join('')}</div>`
    }
    const name = contact
    actions['phone-inbox'] = () => {
      list()
      refresh()
    }
    const conversation = sent
      .filter((m) => m.topic.neighbor === name)
      .map(
        ({ topic, day }) =>
          `<div class="phone-thread">
        ${day ? '<small>' + when(day) + '</small>' : ''}
        <p aria-label="You">${safe(topic.question)}</p><p aria-label="${name}">${safe(topic.reply)}</p>
      </div>`,
      )
      .join('')
    const questions = topics
      .map((topic, i) => {
        if (topic.neighbor !== name || sent.some((m) => m.topic.id === topic.id)) return ''
        const key = 'phone-send-' + i
        actions[key] = () => play({ type: 'message', topic: topic.id }, updated)
        return button(key, topic.question)
      })
      .join('')
    return `<div class="phone-chat-head">${button('phone-inbox', '‹ Messages')}${portrait(name)}<h3>${name}</h3></div>
      <div class="phone-thread"><p class="greeting">${greetings[name]}</p></div>
      ${conversation}
      ${questions ? '<div class="phone-questions"><b>Ask ' + name + '</b>' + questions + '</div>' : ''}`
  }
  function mount(section: HTMLElement) {
    for (const canvas of section.querySelectorAll<HTMLCanvasElement>('canvas[data-contact]')) {
      const ruth = canvas.dataset.contact === 'Ruth'
      drawGardener(
        canvas.getContext('2d')!,
        15,
        ruth ? 48 : 44,
        'down',
        0,
        ruth
          ? { ...defaultLook, hat: true, hair: 4, shirt: 1 }
          : { ...defaultLook, skin: 3, hair: 1, shirt: 2, overalls: false },
      )
    }
    if (contact) {
      const view = section.querySelector<HTMLElement>('.phone-content')!
      view.scrollTop = view.scrollHeight
    }
  }
  return { list, body, mount }
}
