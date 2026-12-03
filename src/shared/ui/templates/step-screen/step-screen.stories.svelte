<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { StepScreen } from '$shared/ui/templates/step-screen';

	const noop = () => {};

	const { Story } = defineMeta({
		title: 'Templates/StepScreen',
		component: StepScreen,
		tags: ['autodocs'],
		args: {
			title: 'Απόρριψη αιτήματος',
			backHref: '#',
			onBack: noop,
			backLabel: 'Πίσω',
			backIcon: 'chevron-back',
			saveLabel: 'Απόρριψη αιτήματος',
			cancelLabel: 'Να μείνει',
			onCancel: noop,
			onSave: noop,
			placement: 'solo'
		},
		argTypes: {
			placement: { control: 'inline-radio', options: ['page', 'pane', 'solo', 'centred', 'menu'] }
		}
	});
</script>

<Story name="Playground">
	{#snippet template(args)}
		<StepScreen {...args}>
			<p class="text-body-md text-muted-foreground">Ο λόγος, το μήνυμα και τι θα γίνει.</p>
		</StepScreen>
	{/snippet}
</Story>

<Story name="Locked Until A Choice">
	{#snippet template(args)}
		<StepScreen {...args} saveDisabled>
			<p class="text-body-md text-muted-foreground">Επιλέξτε τον λόγο.</p>
		</StepScreen>
	{/snippet}
</Story>

<!-- 🔴 D-W61-2J: a form of saved values — «Άκυρο · Αποθήκευση» both muted while nothing changed. -->
<Story name="Nothing Changed Yet">
	{#snippet template(args)}
		<StepScreen {...args} cancelLabel="Άκυρο" saveLabel="Αποθήκευση" saveDisabled cancelDisabled>
			<p class="text-body-md text-muted-foreground">Τα αποθηκευμένα στοιχεία.</p>
		</StepScreen>
	{/snippet}
</Story>

<Story name="One Way Back">
	{#snippet template(args)}
		<StepScreen {...args} cancelLabel={null} saveLabel="Πίσω στο ραντεβού">
			<p class="text-body-md text-muted-foreground">Το αίτημα δεν μπορεί πια να απορριφθεί.</p>
		</StepScreen>
	{/snippet}
</Story>

<Story name="Nothing Behind It">
	{#snippet template(args)}
		<StepScreen {...args} backHref={null} cancelLabel={null} placement="page">
			<p class="text-body-md text-muted-foreground">
				Μια σελίδα που ανοίγει μόνη της, από έναν σύνδεσμο.
			</p>
		</StepScreen>
	{/snippet}
</Story>

<Story name="A Line Always In Sight">
	{#snippet template(args)}
		<StepScreen
			{...args}
			title="Εξειδικεύσεις"
			cancelLabel="Άκυρο"
			saveLabel="Αποθήκευση"
			barNote="Διαλέξατε 3. Για να διαλέξετε άλλη, βγάλτε μία."
		>
			<div class="flex flex-col gap-3">
				{#each Array.from({ length: 17 }, (_, index) => index + 1) as row (row)}
					<p class="min-h-control-xl text-body-md text-muted-foreground">Γραμμή {row} από 17</p>
				{/each}
			</div>
		</StepScreen>
	{/snippet}
</Story>

<Story name="Beside A Menu Of Sections">
	{#snippet template(args)}
		<StepScreen
			{...args}
			title="Προσαρμογή"
			subtitle="Σύρετε για να διαλέξετε τι φαίνεται."
			cancelLabel="Άκυρο"
			saveLabel="Αποθήκευση"
			placement="menu"
			besideList
		>
			<p class="text-body-md text-muted-foreground">
				Ό,τι ανοίγει μια ενότητα δίπλα στο μενού της.
			</p>
		</StepScreen>
	{/snippet}
</Story>

<!-- 🔴 D-W61-39: the line over the title names the menu's section the screen stands beside — from 950 only. -->
<Story name="Beside A Menu, Its Section Named Over The Title">
	{#snippet template(args)}
		<StepScreen
			{...args}
			eyebrow="Έδρα και ιατρεία"
			eyebrowBesideList
			title="Πατησίων 45"
			subtitle="106 81 Αθήνα"
			cancelLabel="Άκυρο"
			saveLabel="Αποθήκευση"
			placement="menu"
			besideList
		>
			<p class="text-body-md text-muted-foreground">
				Από 950 η γραμμή πάνω από τον τίτλο λέει σε ποια ενότητα του μενού στέκεται η σελίδα.
			</p>
		</StepScreen>
	{/snippet}
</Story>

<!-- 🔴 D-W61-89: a title of words the doctor typed (an item's description) on two lines at most. -->
<Story name="A Typed Title, Two Lines At Most">
	{#snippet template(args)}
		<StepScreen
			{...args}
			eyebrow="Είδη και τιμές"
			eyebrowBesideList
			title="Ιατρική επίσκεψη στο ιατρείο με ηλεκτροκαρδιογράφημα ηρεμίας, μέτρηση αρτηριακής πίεσης και γνωμάτευση για την εργασία"
			titleClamp
			cancelLabel="Άκυρο"
			saveLabel="Αποθήκευση"
			placement="menu"
			besideList
		>
			<p class="text-body-md text-muted-foreground">
				Ο τίτλος είναι η αποθηκευμένη περιγραφή του είδους, σε δύο γραμμές το πολύ.
			</p>
		</StepScreen>
	{/snippet}
</Story>

<Story name="A Step Of Three, Its Way On In The Content">
	{#snippet template(args)}
		<StepScreen
			{...args}
			eyebrow="Νέο ιατρείο · 1 από 3"
			title="Πού είναι το νέο ιατρείο;"
			subtitle="Γράψτε τη διεύθυνση και διαλέξτε την από τις προτάσεις."
			cancelLabel="Άκυρο"
			saveLabel={null}
		>
			<p class="text-body-md text-muted-foreground">Μια λίστα: η επιλογή μιας γραμμής προχωρά.</p>
		</StepScreen>
	{/snippet}
</Story>
