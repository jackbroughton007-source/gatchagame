# Gacha Word Quest — Master Project Plan

**Purpose:** Keep the game’s learning goal, classroom rules, visual direction, and technical boundaries in one place. Read this before making changes so each update stays consistent with the project.

**Project status:** Local prototype. The game and its artwork have not been published from this project folder. The shop-style question layout and capsule movement still need a visual check in the running game before being treated as finished.

## 1. What the game is for

Gacha Word Quest is a vocabulary-recall game for Japanese elementary and middle school English learners. A player or teacher reads a category prompt, enters one English answer, and sees a gacha character whose rarity and points reflect that answer’s assigned tier.

The game should reward recall and encourage students to try words they know. It should not assume that learners are native speakers or “English geniuses.” Familiar, teachable words should be valid, and higher tiers should be attainable without requiring obscure vocabulary.

## 2. Classroom play rules

- The game has **seven questions per session**. These are the first carefully reviewed questions; question quality and answer coverage matter more than adding many categories.
- Play supports **Solo** and **Whole Class** on one device. The teacher can operate the shared screen by typing. There are no class codes or student devices to coordinate.
- Each question gives the player **30 seconds** and allows **unlimited attempts** until a recognized answer is entered, time runs out, or the player passes.
- Passing is allowed. Hints are not part of the planned classroom flow.
- Accept an answer only when it matches a teacher-reviewed answer or alias, including a clear, unambiguous small spelling mistake. Do not silently accept an unrelated answer just because it is vaguely similar.
- Every reasonable word a learner might know or have been taught for a prompt should be in that prompt’s reviewed answer bank. Fuzzy spelling tolerance helps with typos; it does not replace answer-bank coverage.
- Show Japanese support for prompts and accepted answers. Example sentences and pronunciation features are not required.

## 3. Rarity and scoring

The accepted answer’s tier determines both the collected character and the score. The score is a fixed base reward for each answer, not a random lottery roll:

| Tier | Base points | Editorial intent |
| --- | ---: | --- |
| Common | 200 | Very familiar, likely first answers |
| Uncommon | 400 | Familiar or taught, but less immediate |
| Rare | 800 | Reasonable learner vocabulary that is less often recalled |
| Super Rare | 1,600 | More surprising, while still suitable for the class |
| Legendary | 3,200 | Most surprising valid answers; still age- and level-appropriate |

Rarity is a **teacher-reviewed classroom judgment**, not a claim about objective English word frequency. Do not fill high tiers with specialist or needlessly obscure terms. Review tiers against the vocabulary the intended class has learned and the words they can reasonably recall.

## 4. Gameplay and animation direction

The desired round flow is:

1. Start screen: choose Solo or Whole Class.
2. Shop scene: display the category and Japanese support in a compact question card. Keep the gacha machine large and prominent beside it. Put the timer, answer field, and GO button together in a separate compact box.
3. Answer: the entered word becomes the player’s word coin and travels sideways into the machine’s coin slot.
4. Gacha: the machine rocks; the capsules inside rattle independently; a rarity-colored capsule comes out.
5. Reveal: pause for a dramatic beat, open the capsule, and reveal the character, rarity, accepted word, Japanese translation, and points.
6. Continue or stop: the player can go to the next question or finish early.
7. Results: show total points, collected characters, each round’s word and score, and any unrecognized entries for teacher review.

The art direction is cute pixel art with cream shop interiors, pastel shelves, tiled floors, bold dark outlines, and clear rarity colors. Use the user-provided machine, coin, and five rarity characters. The reference game is guidance for pacing and layout; use this project’s own artwork and implementation rather than copying its exact art or source code.

Animation quality matters. Keep the coin path aligned to the slot, let the machine movement follow the coin entry, stagger capsule movement so the balls do not all bounce as one object, and make the reveal slower than the input action. The machine image is a flattened illustration, so separately extracted capsule sprites are layered over it. The current project has 15 capsule image layers; the earlier movement was too subtle, so the latest CSS increases it. **Do not call the animation finished until it has been visibly checked in the running game.** If the layers look like doubled/ghost images, improve the artwork separation or movement rather than claiming success.

## 5. Content and answer checking

`data/questions.json` is the source of truth for prompts and answer banks. Each question contains an `id`, `category`, `promptEn`, `promptJa`, and `answers`. Each answer contains a canonical `word`, its `ja` translation, a rarity `tier`, and optional `aliases`.

When expanding a question, think broadly about ordinary learner responses: common synonyms, familiar variants, singular/plural forms, regional names, and words that fit the prompt even if another category might also claim them. Check whether each word genuinely fits the prompt before adding it. Keep the learner’s vocabulary level and the intended class in mind.

Answer matching is local and deterministic: normalize capitalization and punctuation, check canonical words and aliases, then allow a conservative typo match only when it points unambiguously to one reviewed answer. Do not add an external AI dependency for answer judging. Keep recording misses so a teacher can review plausible omissions after play.

## 6. Files and responsibilities

- `index.html`, `styles.css`, `game.js`: game interface, presentation, round flow, answer matching, timer, score, and animations.
- `data/questions.json`: the seven teacher-reviewed prompts and answer banks.
- `editor.html`, `editor.css`, `editor.js`: on-device teacher editor for the separate word-list file. Drafts are stored in browser `localStorage`; export JSON for publishing.
- `public/assets/`: supplied art, five rarity characters, machine, coin, extracted machine capsule layers, and the shop background.
- `README.md`: setup and editing instructions.

This is a small static site with no framework or package dependencies. Keep it usable on one shared screen and on narrow screens. Preserve Japanese text and accessible labels when changing the markup.

## 7. Change rules for Codex

- Read `PROJECT_PLAN.md` before changing project code, art, content, or gameplay.
- Treat this plan as the current product agreement. If the user changes a decision, follow the user and update the plan so it remains current.
- Keep the question bank separate from the game code. Preserve exactly seven questions unless the user explicitly changes the seven-question requirement.
- Do not casually reassign point values, add hints, add example sentences/pronunciation, add network/class-code features, or introduce student accounts.
- Do not overwrite or replace the original supplied art when creating derivative sprite layers. Keep source artwork intact.
- Be explicit about what was actually previewed. A code change is not proof that a visual animation works.
- Do not publish, push, or upload project files unless the user explicitly asks for that action in the current task.

## 8. Current next priorities

1. Visually preview and tune the independently moving capsule layers and sideways coin-to-slot animation.
2. Visually preview the shop background and compact question/answer layout at desktop and mobile sizes.
3. Continue teacher review of all seven answer banks and rarity assignments with the intended learners in mind.
4. Keep the local project and any GitHub Pages copy in sync only when the user requests an upload or publish action.
