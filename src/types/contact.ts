export interface OutboundEmail {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

export interface ContactMessage {
  fullName: string;
  email: string;
  phone?: string;
  message: string;
  createdAt: string;
}
