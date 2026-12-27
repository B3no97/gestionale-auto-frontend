export interface ActionDialogOptions {
  title: string;
  description: string;
  summary?: Array<{ label: string; value: string }>;
  reasonRequired?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  initialReason?: string;
  dateLabel?: string;
  initialDate?: string;
  confirmLabel: string;
  execute: (value: ActionDialogValue) => Promise<void>;
}
export interface ActionDialogValue { reason: string; date: string; }
