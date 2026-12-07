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
  /** Set when the message is about a job; its photos are then also added to the job's attachments. The words are not added to the notes. */
  jobId?: string | null
  jobNum?: string | null
  /** The work order of that job. */
  workOrderId?: string | null
  /** Set when the message is a job note its author copied to the dispatcher: the note it came from. */
  noteId?: string | null
  data: string
  /** Epoch milliseconds. */
  created: number | string
  attachments: MessageAttachment[]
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

/** An open job a message can be about. */
export interface JobChoice {
  id: string
  num: string | null
  propertyName: string | null
  unit: string | null
  status: string | null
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

  /** The user's open jobs, for choosing what a message is about. */
  async jobs(userId: string): Promise<JobChoice[]> {
    const payload = await this.data<JobChoice[] | null>(await this.get(`/users/${userId}/messages/jobs`), 'Couldn’t load the user’s jobs.')
    return Array.isArray(payload) ? payload : []
  }

  /** Writes to a user, then sends the images one by one. A message about a job adds its photos to the job's attachments, not its words to the notes. */
  async send(userId: string, text: string, jobId: string | null, images: File[]): Promise<Message> {
    let message = await this.data<Message>(
      await this.post(`/users/${userId}/messages`, { data: text.trim(), jobId: jobId || undefined }),
      'Couldn’t send the message.',
    )
    for (const image of images) {
      const form = new FormData()
      form.append('file', image)
      try {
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
