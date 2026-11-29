import '@aarongustafson/pull-to-refresh/define.js';

const element = document.createElement('pull-to-refresh');
element.indicatorMessage = 'Pull to check';
element.releaseMessage = null;
element.refreshingMessage = undefined;
const authored: string | null = element.indicatorMessage;
const refreshed: boolean = element.refreshMessages();
const legacy: string = element.indicatorText;
element.indicatorText = undefined;
// @ts-expect-error Messages must be strings or nullish removals.
element.releaseMessage = 42;
console.log(authored, refreshed, legacy);
