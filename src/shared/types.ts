export interface PhoneItem {
  email: string;
  mobile: string | null;
}

export interface RestSanitizationParams {
  rowValue?: string | null;
  isEnabled?: boolean;
  isExternalRecipientCanSendSecure?: boolean;
  [key: string]: unknown;
}

export interface RestLogEntry {
  message?: string;
  level?: string;
  timestamp: string;
}

export interface RestSendReportRecipient {
  viewName?: string;
  eMail: string;
  userName?: string;
  isSender?: boolean;
  isConfirmationNeed?: boolean;
  domainUser?: string;
  phone?: string;
  lastName?: string;
  firstName?: string;
  mailRecipientType?: number;
  isSecureSending?: boolean;
  [key: string]: unknown;
}

export interface RestSendReportFile {
  name: string;
  [key: string]: unknown;
}

export interface RestSendReportRequest {
  sender: RestSendReportRecipient;
  recipients: RestSendReportRecipient[];
  files: RestSendReportFile[];
  subject: string;
  body: string;
  counter: number;
  cltParams: string;
  senderEmail: string;
  token?: string;
  itemId?: string;
}

export type Req =
  | { type: 'lookup'; emails: string[] }
  | { type: 'save'; items: { email: string; mobile: string }[] }
  | { type: 'rest02-get-user-data' }
  | { type: 'rest02-get-sanitization-params'; email: string; token?: string; itemId?: string }
  | { type: 'rest02-add-report-transaction'; payload: RestSendReportRequest }
  | { type: 'rest02-send-log'; email?: string; logContent: RestLogEntry[]; token?: string; itemId?: string };

export type Res = { ok: true; data: unknown } | { ok: false; error: string };
