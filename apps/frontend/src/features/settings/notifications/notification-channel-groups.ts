import { Bell, Mail, MessageSquare, Send, Webhook } from 'lucide-react';

/** The kinds of channel, in the order the page lists them, with their text and icon. */
export const CHANNEL_GROUPS = [
  {
    type: 'email' as const,
    title: 'notifications.email' as const,
    hint: 'notifications.emailHint' as const,
    add: 'notifications.addEmail' as const,
    empty: 'notifications.noEmail' as const,
    icon: Mail,
  },
  {
    type: 'webhook' as const,
    title: 'notifications.webhooks' as const,
    hint: 'notifications.webhooksHint' as const,
    add: 'notifications.addWebhook' as const,
    empty: 'notifications.noWebhooks' as const,
    icon: Webhook,
  },
  {
    type: 'telegram' as const,
    title: 'notifications.telegram' as const,
    hint: 'notifications.telegramHint' as const,
    add: 'notifications.addTelegram' as const,
    empty: 'notifications.noTelegram' as const,
    icon: Send,
  },
  {
    type: 'ntfy' as const,
    title: 'notifications.ntfy' as const,
    hint: 'notifications.ntfyHint' as const,
    add: 'notifications.addNtfy' as const,
    empty: 'notifications.noNtfy' as const,
    icon: Bell,
  },
  {
    type: 'discord' as const,
    title: 'notifications.discord' as const,
    hint: 'notifications.discordHint' as const,
    add: 'notifications.addDiscord' as const,
    empty: 'notifications.noDiscord' as const,
    icon: MessageSquare,
  },
  {
    type: 'slack' as const,
    title: 'notifications.slack' as const,
    hint: 'notifications.slackHint' as const,
    add: 'notifications.addSlack' as const,
    empty: 'notifications.noSlack' as const,
    icon: MessageSquare,
  },
];

export type ChannelGroup = (typeof CHANNEL_GROUPS)[number];
