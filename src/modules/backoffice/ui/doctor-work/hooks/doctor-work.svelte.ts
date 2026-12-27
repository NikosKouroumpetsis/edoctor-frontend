import { createContext } from '$shared/lib/headless';

/**
 * What the open pages tell the bar over them: whether something typed is not saved yet. One per page tree, set by the bar's
 * own slice; a page that keeps a draft (the sign-up's) says so through it.
 */
export class DoctorWork {
	#unsaved = $state<() => boolean>(() => false);

	/** Something typed would be lost by leaving these pages. */
	get unsaved(): boolean {
		return this.#unsaved();
	}

	/** Names who knows of it, for as long as that page lives. */
	watch(unsaved: () => boolean): () => void {
		this.#unsaved = unsaved;
		return () => {
			if (this.#unsaved === unsaved) this.#unsaved = () => false;
		};
	}
}

export const [getDoctorWork, setDoctorWork] = createContext<DoctorWork>('DoctorWork');
