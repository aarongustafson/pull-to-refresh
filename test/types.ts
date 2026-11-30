import '@aarongustafson/pull-to-refresh/define.js';

const element = document.createElement('pull-to-refresh');
element.addEventListener('ptr:refresh', function (event) {
	event.detail.complete();
	const component: typeof element = this;
	// @ts-expect-error Completion does not accept a replacement action.
	event.detail.complete('other');
	console.log(component);
});
const onMove = (event: CustomEvent<{ distance: number }>) => {
	const distance: number = event.detail.distance;
	// @ts-expect-error Pull distance is a number, not a string.
	const text: string = event.detail.distance;
	console.log(distance, text);
};
element.addEventListener('ptr:pull-move', onMove, { passive: true });
element.removeEventListener('ptr:pull-move', onMove);
element.addEventListener('ptr:pull-start', (event) => {
	const detail: null = event.detail;
	console.log(detail);
});
element.addEventListener('ptr:pull-end', (event) => {
	const detail: null = event.detail;
	console.log(detail);
});
element.addEventListener('ptr:refresh-complete', (event) => {
	const detail: null = event.detail;
	console.log(detail);
});
element.addEventListener('keydown', (event) => {
	const key: string = event.key;
	console.log(key);
});
element.addEventListener('application:event', (event) => {
	const native: Event = event;
	console.log(native);
});
element.addEventListener('ptr:refresh', {
	handleEvent(event) {
		console.log(event.type);
	},
});
element.addEventListener('ptr:refresh', null);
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
