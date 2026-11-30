import '@aarongustafson/pull-to-refresh/define.js';

const element = document.createElement('pull-to-refresh');
element.indicatorMessage = 'Pull to check';
element.releaseMessage = null;
element.refreshingMessage = undefined;
const authored: string | null = element.indicatorMessage;
const refreshed: boolean = element.refreshMessages();
const legacy: string = element.indicatorText;
const refreshing: boolean = element.isRefreshing;
// @ts-expect-error Interaction state is observation-only; use triggerRefresh/completeRefresh.
element.isRefreshing = false;
element.indicatorText = undefined;
element.refreshTimeout = 0;
element.refreshTimeout = null;
const timeout: number = element.refreshTimeout;
// @ts-expect-error Timeout configuration is numeric or nullish.
element.refreshTimeout = '2000';
// @ts-expect-error Messages must be strings or nullish removals.
element.releaseMessage = 42;
console.log(authored, refreshed, legacy, timeout, refreshing);
