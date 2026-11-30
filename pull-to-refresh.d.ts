export interface PullToRefreshMessages {
	'indicator-message'?: string;
	'release-message'?: string;
	'refreshing-message'?: string;
}

/** @deprecated Prefer authored instance/shared messages. */
export interface PullToRefreshTranslationSet {
	indicator?: string;
	release?: string;
	refreshing?: string;
}

export interface PullToRefreshRefreshDetail {
	complete: () => void;
}

export type PullToRefreshRefreshEvent = CustomEvent<PullToRefreshRefreshDetail>;

export declare class PullToRefreshElement extends HTMLElement {
	/** @deprecated Prefer authored instance/shared messages. */
	static customTranslations: Record<string, PullToRefreshTranslationSet>;
	/** @deprecated Prefer authored instance/shared messages. Removal is reserved for a future major release. */
	static registerTranslations(
		translations: Record<string, PullToRefreshTranslationSet>,
	): void;

	threshold: number;
	get refreshTimeout(): number;
	set refreshTimeout(value: number | null | undefined);
	get indicatorMessage(): string | null;
	set indicatorMessage(value: string | null | undefined);
	get releaseMessage(): string | null;
	set releaseMessage(value: string | null | undefined);
	get refreshingMessage(): string | null;
	set refreshingMessage(value: string | null | undefined);
	/** @deprecated Use indicatorMessage or shared JSON messages. */
	get indicatorText(): string;
	set indicatorText(value: string | null | undefined);
	/** @deprecated Use releaseMessage or shared JSON messages. */
	get releaseText(): string;
	set releaseText(value: string | null | undefined);
	/** @deprecated Use refreshingMessage or shared JSON messages. */
	get refreshingText(): string;
	set refreshingText(value: string | null | undefined);
	disabled: boolean;
	disableSelection: boolean;
	readonly indicatorHeight: number;
	/** Component interaction only, not application loading or success. Observe; use commands to transition. */
	readonly isRefreshing: boolean;

	triggerRefresh(): Promise<void>;
	completeRefresh(): void;
	/** Reread messages/language without starting an action; false if disconnected or invalid. */
	refreshMessages(): boolean;
}

declare global {
	interface HTMLElementTagNameMap {
		'pull-to-refresh': PullToRefreshElement;
	}
}
