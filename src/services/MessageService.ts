import { fitPhoto } from '../utils/fitPhoto'
import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'
import type { User } from './User'

/** A person on a message (only the fields the client reads). */
export interface MessageAuthor {
  id: string
  firstName?: string | null
  lastName?: string | null
}

export interface MessageAttachment {
  id: string
  /** The stored file's URL. */
  data: string
  created?: number | string | null
}

/** One message of the conversation with a user (`Message` in tkt-core). */
export interface Message {
  id: string
  /** The user the conversation is with. */
  userId: string
  author: MessageAuthor | null
  /** Set when the message is about a job; its photos are then also added to the job's attachments. */
  jobId?: string | null
  jobNum?: string | null
  /** The work order of that job. */
  workOrderId?: string | null
  /** Set when the message and a job note were written together: that note. */
  noteId?: string | null
  data: string
  /** The translation of a message typed on a phone set to Spanish, once there is one. */
  english?: string | null
  /** The translation of a message from the office, for Spanish phones. */
  spanish?: string | null
  /** Epoch milliseconds. */
  created: number | string
  attachments: MessageAttachment[]
  /** Someone else wrote it and the conversation’s user has opened their messages since. */
  read?: boolean
}

/** How many messages of a conversation are loaded at a time. */
export const PAGE_SIZE = 30

/** A conversation and its latest message (`Conversation` in tkt-core). */
export interface Conversation {
  /** The user the conversation is with. */
  userId: string
  firstName?: string | null
  lastName?: string | null
  authorId: string
  data: string
  /** ISO instant. */
  created: string
  /** The latest message has a photo. */
  photo: boolean
  /** That user has written since the inbox was last read. */
  unread: boolean
}

class MessageService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  /**
   * A page of the conversation with a user, oldest first (`GET /users/{id}/messages`): the latest messages, or with
   * `before` (a message id) the ones older than it. Admin, Super Admin or Dispatcher.
   */
  async thread(userId: string, before?: string): Promise<Message[]> {
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) })
    if (before) query.set('before', before)
    const payload = await this.data<Message[] | null>(await this.get(`/users/${userId}/messages?${query}`), 'Couldn’t load the messages.')
    return Array.isArray(payload) ? payload : []
  }

  /** Every conversation, newest message first (`GET /message-conversations`). */
  async conversations(): Promise<Conversation[]> {
    const payload = await this.data<Conversation[] | null>(await this.get('/message-conversations'), 'Couldn’t load the conversations.')
    return Array.isArray(payload) ? payload : []
  }

  /** Marks the conversation as read by the signed-in user, up to this message. */
  async seen(userId: string, messageId: string): Promise<void> {
    const response = await this.post(`/users/${userId}/messages/${messageId}/seen`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Couldn’t mark the conversation as read.'))
  }

  /** The people a new message can be written to (`GET /message-recipients`). */
  async recipients(): Promise<User[]> {
    const payload = await this.data<User[] | null>(await this.get('/message-recipients'), 'Couldn’t load the people to write to.')
    return Array.isArray(payload) ? payload : []
  }

  /** Writes to a user, then sends the images one by one. `addToJobNotes` false keeps a reply out of the job's notes. */
  async send(userId: string, text: string, images: File[], addToJobNotes = true): Promise<Message> {
    let message = await this.data<Message>(
      await this.post(`/users/${userId}/messages`, { data: text.trim(), addToJobNotes }),
      'Couldn’t send the message.',
    )
    for (const image of images) {
      const form = new FormData()
      try {
        form.append('file', await fitPhoto(image))
        message = await this.data<Message>(await this.post(`/users/${userId}/messages/${message.id}/attachments`, form), 'Couldn’t send a photo.')
      } catch (reason) {
        const detail = reason instanceof Error ? reason.message : 'Couldn’t send a photo.'
        throw new Error(`Your message was sent, but a photo could not be: ${detail}`)
      }
    }
    return message
  }
}

export { MessageService }
export const messageService = new MessageService(auth)
