export function mount(root) {
	const component = root.querySelector('pull-to-refresh');
	const status = root.querySelector('#status');
	const random = root.querySelector('#random');
	const form = root.querySelector('[data-refresh]');
	const view = (root.ownerDocument || root).defaultView;
	let active = true;
	let pending = false;
	let timer;
	let complete;
	const submit = (event) => {
		if (typeof component.triggerRefresh !== 'function') return;
		event.preventDefault();
		if (!pending && !component.isRefreshing) component.triggerRefresh();
	};
	const refresh = (event) => {
		if (pending) {
			event.detail.complete();
			return;
		}
		pending = true;
		complete = event.detail.complete;
		status.textContent = 'Actualizando...';
		timer = view.setTimeout(() => {
			if (!active) return;
			try {
				random.textContent = Math.floor(Math.random() * 1000);
				status.textContent =
					'¡Completo! Use Actualizar o deslice de nuevo.';
			} catch (error) {
				console.error('Example refresh failed.', error);
				status.textContent =
					'No se pudo actualizar. El número anterior no ha cambiado. Use Actualizar para volver a intentarlo.';
			} finally {
				const finish = complete;
				complete = undefined;
				pending = false;
				finish();
			}
		}, 1500);
	};
	form.addEventListener('submit', submit);
	component.addEventListener('ptr:refresh', refresh);
	return () => {
		active = false;
		view.clearTimeout(timer);
		form.removeEventListener('submit', submit);
		component.removeEventListener('ptr:refresh', refresh);
		const finish = complete;
		complete = undefined;
		if (finish) finish();
	};
}
