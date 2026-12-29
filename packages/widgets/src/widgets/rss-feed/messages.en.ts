export const en = {
  'pageWidgets.widgetRssFeed': 'RSS / Atom feed',
  'pageWidgets.widgetRssFeedDesc': 'Follow recent entries from an RSS or Atom feed',
  'rssWidget.feedUrl': 'Feed URL',
  'rssWidget.feedUrlPlaceholder': 'https://example.com/feed.xml',
  'rssWidget.feedUrlHint':
    'HTTPS and public addresses are required unless private network access is enabled.',
  'rssWidget.title': 'Display title (optional)',
  'rssWidget.titlePlaceholder': 'Leave empty to use the feed title',
  'rssWidget.limit': 'Entries',
  'rssWidget.allowPrivateNetwork': 'Allow HTTP and private/LAN network addresses',
  'rssWidget.allowPrivateNetworkHint':
    'Enable only for trusted feeds on your local network. Redirects and URL credentials remain blocked.',
  'rssWidget.unconfigured': 'Enter a feed URL to display recent entries.',
  'rssWidget.loading': 'Loading feed…',
  'rssWidget.empty': 'No entries found in this feed.',
  'rssWidget.error': 'Could not load this feed.',
  'rssWidget.policyBlocked':
    'Blocked by network policy. Enable private network access in widget settings if this feed uses HTTP or a private address.',
  'rssWidget.stale': 'Showing cached entries; refresh failed.',
  'rssWidget.openEntry': 'Open entry in new tab: {title}',
  'rssWidget.noDate': 'Undated',
  'widgetField.rss.date': 'Entry dates',
} as const;
