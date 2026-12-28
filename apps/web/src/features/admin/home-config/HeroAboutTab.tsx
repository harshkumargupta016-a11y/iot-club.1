import { useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import type {
	HeroSelectableItemDto,
	UpdateHomePageConfigInput,
} from "@iot-club/shared";
import {
	Button,
	Card,
	Input,
	Select,
	StatusBadge,
	Textarea,
} from "../../../components/ui/Primitives";
import { fromIstDateTimeInput, toIstDateTimeInput } from "../../../lib/date-input";
import { formatDateTime } from "../../../lib/format-date";

export function HeroAboutTab({
	draft,
	setDraft,
	uploadingLogo,
	onNavbarLogoUpload,
	heroOptions = [],
	heroOptionsLoading = false,
}: {
	draft: UpdateHomePageConfigInput;
	setDraft: Dispatch<SetStateAction<UpdateHomePageConfigInput>>;
	uploadingLogo: boolean;
	onNavbarLogoUpload: (e: ChangeEvent<HTMLInputElement>) => Promise<void>;
	heroOptions?: HeroSelectableItemDto[];
	heroOptionsLoading?: boolean;
}) {
	const [selectedOptionKey, setSelectedOptionKey] = useState("");
	const selectedSlides = draft.heroSlides;
	const selectedKeys = new Set(
		selectedSlides.map((s) => `${s.targetType}:${s.targetId}`),
	);
	const availableOptions = heroOptions.filter(
		(opt) => !selectedKeys.has(`${opt.targetType}:${opt.id}`),
	);
	const optionsByKey = new Map(
		heroOptions.map((opt) => [`${opt.targetType}:${opt.id}`, opt]),
	);

	const handleAddSlide = () => {
		if (!selectedOptionKey || selectedSlides.length >= 5) return;
		const item = optionsByKey.get(selectedOptionKey);
		if (!item) return;
		setDraft((p) => ({
			...p,
			heroSlides: [
				...p.heroSlides,
				{ targetType: item.targetType, targetId: item.id },
			],
		}));
		setSelectedOptionKey("");
	};

	const handleMoveSlide = (index: number, delta: -1 | 1) => {
		const targetIndex = index + delta;
		if (targetIndex < 0 || targetIndex >= selectedSlides.length) return;
		setDraft((p) => {
			const next = [...p.heroSlides];
			const [moved] = next.splice(index, 1);
			if (!moved) return p;
			next.splice(targetIndex, 0, moved);
			return { ...p, heroSlides: next };
		});
	};

	const handleRemoveSlide = (index: number) => {
		setDraft((p) => ({
			...p,
			heroSlides: p.heroSlides.filter((_, i) => i !== index),
		}));
	};
	return (
		<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<div className="space-y-6">
				<Card className="space-y-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<h2 className="text-lg font-semibold text-ink-primary">
							Navbar Logo
						</h2>
						<div className="flex items-center gap-2">
							<label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-subtle">
								<Upload className="h-3.5 w-3.5" aria-hidden="true" />
								<span>{uploadingLogo ? "Uploading..." : "Upload Logo"}</span>
								<input
									type="file"
									accept="image/png,image/webp,image/jpeg"
									className="sr-only"
									disabled={uploadingLogo}
									onChange={(e) => {
										void onNavbarLogoUpload(e);
									}}
								/>
							</label>
							{draft.navbarLogo ? (
								<Button
									size="sm"
									variant="secondary"
									onClick={() => {
										setDraft((p) => ({ ...p, navbarLogo: null }));
									}}
								>
									Reset Default
								</Button>
							) : null}
						</div>
					</div>

					<div className="flex flex-col gap-4 rounded-md border border-line bg-subtle p-3 sm:flex-row sm:items-center">
						<div className="flex h-14 w-32 shrink-0 items-center justify-center rounded border border-line bg-surface p-1.5">
							{draft.navbarLogo?.url ? (
								<img
									src={draft.navbarLogo.url}
									alt={draft.navbarLogo.alt || "IoT Club"}
									className="max-h-full max-w-full object-contain"
								/>
							) : (
								<span className="text-xs font-medium text-ink-muted">
									Default Logo
								</span>
							)}
						</div>
						<p className="text-xs leading-relaxed text-ink-secondary">
							Recommended: transparent PNG or SVG, horizontal aspect ratio ~3:1
							or square 1:1, max 2 MB - automatically scaled with{" "}
							<code>object-contain</code> inside the navbar badge.
						</p>
					</div>

					{draft.navbarLogo ? (
						<Input
							label="Logo Alt Text"
							value={draft.navbarLogo.alt}
							onChange={(e) => {
								setDraft((p) => ({
									...p,
									navbarLogo: p.navbarLogo
										? { ...p.navbarLogo, alt: e.target.value }
										: null,
								}));
							}}
						/>
					) : null}
				</Card>

				<Card className="space-y-4">
					<h2 className="text-lg font-semibold text-ink-primary">
						Hero Section
					</h2>
					<Input
						label="Eyebrow"
						value={draft.hero.eyebrow}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								hero: { ...p.hero, eyebrow: e.target.value },
							}));
						}}
					/>
					<div className="grid grid-cols-2 gap-3">
						<Input
							label="Title Top"
							value={draft.hero.titleTop}
							onChange={(e) => {
								setDraft((p) => ({
									...p,
									hero: { ...p.hero, titleTop: e.target.value },
								}));
							}}
						/>
						<Input
							label="Title Bottom"
							value={draft.hero.titleBottom}
							onChange={(e) => {
								setDraft((p) => ({
									...p,
									hero: { ...p.hero, titleBottom: e.target.value },
								}));
							}}
						/>
					</div>
					<Textarea
						label="Tagline Strip"
						value={draft.hero.tagline}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								hero: { ...p.hero, tagline: e.target.value },
							}));
						}}
					/>
				</Card>

				<Card className="space-y-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-lg font-semibold text-ink-primary">
								Hero Display Mode &amp; Slideshow
							</h2>
							<p className="text-xs text-ink-secondary">
								Switch between the default IoT Club hero or up to 5 live
								events, workshops, sessions, or hackathons.
							</p>
						</div>
					</div>

					<div
						className="grid grid-cols-1 gap-2 sm:grid-cols-2"
						role="radiogroup"
						aria-label="Hero display mode"
					>
						<button
							type="button"
							role="radio"
							aria-checked={draft.heroMode !== "featured"}
							onClick={() => {
								setDraft((p) => ({ ...p, heroMode: "default" }));
							}}
							className={`rounded-md border px-3 py-2.5 text-left text-sm transition ${
								draft.heroMode !== "featured"
									? "border-line-strong bg-accent-soft font-semibold text-accent-text"
									: "border-line bg-surface text-ink-secondary hover:bg-subtle"
							}`}
						>
							<div>Default IoT Club Hero</div>
							<div className="text-xs font-normal opacity-80">
								Static hardware props &amp; wordmark
							</div>
						</button>
						<button
							type="button"
							role="radio"
							aria-checked={draft.heroMode === "featured"}
							onClick={() => {
								setDraft((p) => ({ ...p, heroMode: "featured" }));
							}}
							className={`rounded-md border px-3 py-2.5 text-left text-sm transition ${
								draft.heroMode === "featured"
									? "border-line-strong bg-accent-soft font-semibold text-accent-text"
									: "border-line bg-surface text-ink-secondary hover:bg-subtle"
							}`}
						>
							<div>Featured Slideshow</div>
							<div className="text-xs font-normal opacity-80">
								Live Events &amp; Hackathons ({selectedSlides.length}/5)
							</div>
						</button>
					</div>

					{draft.heroMode === "featured" ? (
						<div className="space-y-4 border-t border-line pt-4">
							<div className="flex flex-col gap-2 sm:flex-row sm:items-end">
								<div className="flex-1">
									<Select
										label="Add Event or Hackathon Slide"
										value={selectedOptionKey}
										disabled={
											heroOptionsLoading ||
											selectedSlides.length >= 5 ||
											availableOptions.length === 0
										}
										onChange={(e) => {
											setSelectedOptionKey(e.target.value);
										}}
									>
										<option value="">
											{heroOptionsLoading
												? "Loading events & hackathons..."
												: selectedSlides.length >= 5
													? "Maximum 5 slides reached"
													: availableOptions.length === 0
														? "No additional public items available"
														: "Select an event, workshop, session, or hackathon..."}
										</option>
										{availableOptions.map((opt) => (
											<option
												key={`${opt.targetType}:${opt.id}`}
												value={`${opt.targetType}:${opt.id}`}
											>
												[{opt.badge}] {opt.title}
											</option>
										))}
									</Select>
								</div>
								<Button
									type="button"
									size="sm"
									variant="secondary"
									disabled={!selectedOptionKey || selectedSlides.length >= 5}
									onClick={handleAddSlide}
								>
									<Plus className="h-4 w-4" aria-hidden="true" />
									<span>Add Slide</span>
								</Button>
							</div>

							{selectedSlides.length === 0 ? (
								<p className="rounded-md border border-dashed border-line bg-subtle p-3 text-xs text-ink-secondary">
									No slides selected yet. Add at least 1 slide above—while empty,
									the public Home Page automatically falls back to the default
									IoT Club hero.
								</p>
							) : (
								<div className="space-y-3">
									{selectedSlides.map((slide, index) => {
										const key = `${slide.targetType}:${slide.targetId}`;
										const item = optionsByKey.get(key);
										return (
											<div
												key={key}
												className="space-y-2.5 rounded-md border border-line bg-subtle p-3"
											>
												<div className="flex flex-wrap items-start justify-between gap-2">
													<div className="min-w-0 flex-1 space-y-1">
														<div className="flex flex-wrap items-center gap-2">
															<StatusBadge tone="info">
																{item?.badge ?? slide.targetType}
															</StatusBadge>
															<span className="truncate text-sm font-semibold text-ink-primary">
																{item?.title ?? `Item (${slide.targetId})`}
															</span>
														</div>
														{item ? (
															<p className="text-xs text-ink-secondary">
																{formatDateTime(item.startsAt)} &bull;{" "}
																{item.venue}
																{!item.coverImageUrl
																	? " • No cover image uploaded"
																	: ""}
															</p>
														) : null}
													</div>

													<div className="flex items-center gap-1">
														<Button
															type="button"
															size="sm"
															variant="secondary"
															aria-label={`Move slide ${index + 1} up`}
															disabled={index === 0}
															onClick={() => {
																handleMoveSlide(index, -1);
															}}
														>
															<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
														</Button>
														<Button
															type="button"
															size="sm"
															variant="secondary"
															aria-label={`Move slide ${index + 1} down`}
															disabled={index === selectedSlides.length - 1}
															onClick={() => {
																handleMoveSlide(index, 1);
															}}
														>
															<ArrowDown
																className="h-3.5 w-3.5"
																aria-hidden="true"
															/>
														</Button>
														<Button
															type="button"
															size="sm"
															variant="secondary"
															aria-label={`Remove slide ${index + 1}`}
															onClick={() => {
																handleRemoveSlide(index);
															}}
														>
															<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
														</Button>
													</div>
												</div>

												<Input
													label="CTA Button Override (optional, max 32 chars)"
													maxLength={32}
													placeholder="Smart default (e.g. Register Now)"
													value={slide.ctaLabel ?? ""}
													onChange={(e) => {
														const nextVal = e.target.value;
														setDraft((p) => ({
															...p,
															heroSlides: p.heroSlides.map((s, i) =>
																i === index
																	? { ...s, ctaLabel: nextVal }
																	: s,
															),
														}));
													}}
												/>

												<div className="grid gap-3 sm:grid-cols-2">
													<Input
														label="Stage Label (Optional)"
														maxLength={40}
														placeholder="e.g. Registration closes"
														value={slide.stageLabel ?? ""}
														onChange={(e) => {
															const nextVal = e.target.value;
															setDraft((p) => ({
																...p,
																heroSlides: p.heroSlides.map((s, i) =>
																	i === index
																		? { ...s, stageLabel: nextVal }
																		: s,
																),
															}));
														}}
													/>
													<Input
														label="Stage Ends At (Optional, IST)"
														type="datetime-local"
														value={toIstDateTimeInput(slide.stageEndsAt)}
														onChange={(e) => {
															const iso = fromIstDateTimeInput(e.target.value);
															setDraft((p) => ({
																...p,
																heroSlides: p.heroSlides.map((s, i) =>
																	i === index
																		? { ...s, stageEndsAt: iso }
																		: s,
																),
															}));
														}}
													/>
												</div>
												<p className="text-xs text-ink-secondary">
													Optional. For linked events, the active stage end
													time is filled automatically unless overridden here.
												</p>
											</div>
										);
									})}
								</div>
							)}
						</div>
					) : null}
				</Card>
			</div>

			<div className="space-y-6">
				<Card className="space-y-4">
					<h2 className="text-lg font-semibold text-ink-primary">
						About Section
					</h2>
					<Input
						label="Headline"
						value={draft.about.headline}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								about: { ...p.about, headline: e.target.value },
							}));
						}}
					/>
					<Textarea
						label="Description"
						value={draft.about.subtext}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								about: { ...p.about, subtext: e.target.value },
							}));
						}}
					/>
					<Input
						label="Microcontroller Caption"
						value={draft.about.caption}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								about: { ...p.about, caption: e.target.value },
							}));
						}}
					/>
				</Card>

				<Card className="space-y-4">
					<h2 className="text-lg font-semibold text-ink-primary">
						Events Section Heading
					</h2>
					<p className="text-xs text-ink-secondary">
						Actual events are fetched dynamically from the Events module and
						sorted into Upcoming / Past by current date.
					</p>
					<Input
						label="Title"
						value={draft.eventsSection.title}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								eventsSection: {
									...p.eventsSection,
									title: e.target.value,
								},
							}));
						}}
					/>
					<Input
						label="Subtitle"
						value={draft.eventsSection.subtitle}
						onChange={(e) => {
							setDraft((p) => ({
								...p,
								eventsSection: {
									...p.eventsSection,
									subtitle: e.target.value,
								},
							}));
						}}
					/>
				</Card>
			</div>
		</div>
	);
}
