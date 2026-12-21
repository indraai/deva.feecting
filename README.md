# Feecting Deva

[![npm](https://img.shields.io/npm/v/@indra.ai/deva.feecting)](https://www.npmjs.com/package/@indra.ai/deva.feecting) [![Tests](https://github.com/indraai/deva.feecting/actions/workflows/test.yml/badge.svg)](https://github.com/indraai/deva.feecting/actions/workflows/test.yml)  [![Publish](https://github.com/indraai/deva.feecting/actions/workflows/publish.yml/badge.svg)](https://github.com/indraai/deva.feecting/actions/workflows/publish.yml)

Feecting Deva is the parser for the #feecting language in Indra.ai and Deva.world. Its agent key is `feecting`. The `parse` method turns Feecting text into `{text, html, data}`, and the `get` method fetches a remote Feecting script with `needle` and parses it. Ask it with `#feecting parse <text>` or `#feecting get <url>`.

## Requirements

- Node.js with npm. Feecting Deva's `package.json` sets `"node": ">=24.23.0"` and `"npm": ">=9.5.1"`. Deva Core declares `"node": ">=24.23.0"` and `"npm": ">=9.5.1"` in its own `package.json`.
- A project with `"type": "module"` in its `package.json`. Feecting Deva is an ES module.
- `@indra.ai/deva` (Deva Core) and `needle`. Both install with Feecting Deva.

## Install

```bash
npm install @indra.ai/deva.feecting --save
```

```js
import FeectingDeva from '@indra.ai/deva.feecting';
```

## Two licenses

A running Deva carries two separate licenses, and each is checked on its own.

- **The core license** comes through the client data as `client.VLA`. Deva Core checks it against the core package's VLA at the start of `init`.
- **The agent license** comes through the license feature data as `features.license.devas.feecting`. Deva Core checks it against the VLA in Feecting Deva's own `package.json` right after the features load and before the start chain. Feecting Deva has no `onInit` of its own, so it has no license check of its own to change or remove.

The agent check compares the sha256 of the whole VLA object, so every field has to match exactly.

## Configuration

Feecting Deva reads the `license` feature from the client you pass to `init()`. The feature data loader puts it in the client, and Deva Core loads it into the Deva at startup, so it must be there before `init()` runs.

```json
"features": {
	"license": {
		"concerns": [],
		"global": [],
		"devas": {
			"feecting": {"uid": "70910325829345493030"}
		}
	}
}
```

- `license.devas.feecting` is the agent VLA. The short form above only shows where it goes. It must be the full `VLA` object from this package's `package.json`, for example:

```js
import pkg from '@indra.ai/deva.feecting/package.json' with {type:'json'};

const devas = {feecting: pkg.VLA}; // goes in features.license.devas
```

## Load it

```js
import FeectingDeva from '@indra.ai/deva.feecting';

const feecting = await FeectingDeva.init(client); // client data provided by your loader
console.log(feecting.id.uid);
```

When the license checks pass, Feecting Deva walks start, enter, done and ready. In `onReady` it reads `this.info().VLA` and prompts `🏄 Feecting Deva Ready > VLA:70910325829345493030`.

To shut it down:

```js
await FeectingDeva.stop();
```

Feecting Deva has no `onStop` of its own, so Deva Core runs the default stop chain. A stopped Deva can start again. Call `init()` again with a client that passes the license check.

## When Feecting Deva refuses to start

If the agent license check fails, Deva Core prompts the message, stops the Deva, and `init()` resolves with that message.

| You see | Why |
| --- | --- |
| `❌ Bad Personal VLA` | `features.license.devas` is there but has no `feecting` entry. |
| `❌ Invalid VLA Check` | The `feecting` entry doesn't match this package's VLA, or the license feature has no `devas`. |

## Methods

`index.js` sets two methods, `parse` and `get`. Deva Core routes a question to them, so `#feecting parse <text>` calls `parse` and `#feecting get <url>` calls `get`.

| Method | What it does |
| --- | --- |
| `parse(packet)` | Parses `packet.q.text` with `utils.parse`, then runs `func.tasks` on the result. It returns `{text, html, data}`, where `data` holds `id`, `params`, `vars`, and `talk`. If the packet is missing, or has no `q.text`, it resolves `⛔️ NO PACKET PROVIDED`. |
| `get(packet)` | Sets the `get` context and calls `func.get`, which fetches the URL in `packet.q.text` with `needle`, stores the URL in `packet.q.meta.url`, and parses the response body with `utils.parse`. It returns the parsed `{text, html, data}`. `get` does not run `func.tasks`, so talk lines in a remote script stay as placeholders. If the fetch fails, it returns `this.err(err, packet, reject)`. |

```js
const answer = await FeectingDeva.question('#feecting parse # Hello');
console.log(answer.a.html); // <h1>Hello</h1>

const remote = await FeectingDeva.question('#feecting get https://example.com/script.feecting');
console.log(remote.a.html);
```

## Feecting syntax

The parser in `_parse.js` turns Feecting text into HTML. The returned `text` keeps the Feecting source, with variables rewritten and placeholders filled in.

| Feecting | HTML |
| --- | --- |
| `# Title`, `## Title`, `### Title`, `#### Title` | `<h1>` to `<h4>` |
| `p: text` | `<p>text</p>` |
| `div:`, `span:`, `h1:` to `h5:`, `article:`, `section:`, `br:` | The matching HTML tag |
| `name: Quinn` (any other `label: value` line) | `<div class="item name"><span class="label">name</span><span class="value">Quinn</span></div>` |
| `l: text` | `<div class="line">text</div>` |
| `::BEGIN:KEY:ID` ... `::END:KEY:ID` | `<div class="CONTAINER KEY" data-id="ID">` ... `</div>` |
| `::begin:key:id` ... `::end:key:id` | `<div class="box key" data-id="id">` ... `</div>` |
| `// comment` | `<div class="comment"> comment</div>` |
| `---` and `===` lines | `<hr>` with `single` or `double` and a size class |
| `**bold**`, `__bold__`, `` `code` `` | `<strong>`, `<strong>`, `<code>` |
| A line of three backticks, code, and three backticks | `<pre><code>` |
| `- item`, `> item`, `1. item` | `line-item`, `list-item`, and `number-item` divs |
| `img: url`, `thumb: url` | An image div and a thumbnail div |
| `link: url`, `link[Label]: url`, `href[Label]: url` | Links |
| `pdf: url`, `youtube: id`, `audio: url` | An iframe, a YouTube embed, and an audio player |
| `button[Label]: command` | A button |
| `[PRESS RETURN]` | A Press Return button |

### Variables

A line like `#color = red`, `@place = home`, or `$cost = 5` sets a variable. The parser stores it in `data.vars` as `{type, name, value}` and rewrites the line as `var[#color]:red`. When one of `color`, `bgcolor`, `bg`, `highlight`, `shadow`, or `size` is set, the HTML is wrapped in `<section class="cover" style="...">` with the matching CSS variables.

### Placeholders

The parser fills these placeholders before it formats the HTML:

| Placeholder | Filled with |
| --- | --- |
| `{{profile.name}}`, `{{profile.copyright}}`, and other `{{profile.x}}` | The agent profile field |
| `{{profile}}` | The agent profile as a `::begin:profile` ... `::end:profile` block of `key: value` lines |
| `{{client.x}}`, `{{agent.x}}`, `{{prompt.x}}` | The client, agent, and prompt data |
| `{{today}}` | The current date and time |

### Talk lines

A `talk:` line asks another Deva a question, such as:

```
talk: #license uid
```

The parser replaces the line with a placeholder and lists it in `data.talk`. `func.tasks` passes the talk events to `func.processor`, which asks each one with `this.question()` and replaces the placeholder with the answer's `text` and `html`. Talk lines need the Deva they name to be loaded and to answer. A talk line wrapped in backticks, `` `talk: #license uid` ``, is shown as code and is not asked.

## Help

Help lives in Feecting files. `help/main.feecting` is the main help page, with the heading `{{profile.name}}`, the profile block, examples of containers, boxes, variables, structures, control logic, iteration, error control, and talking, a hidden block that sets `#color`, `#bgcolor`, and `#bg` from `{{profile.color}}`, `{{profile.bgcolor}}`, and `{{profile.background}}`, and the license block. `help/corpus.feecting` is the help corpus, with the heading `{{profile.name}}` and sections on line labels, containers, boxes, variables, structures, control logic, iteration, error control, and talking. The corpus says: "The first and most basic part of the feecting language is the line labels."

`help(page, dir)` is a Deva Core method that returns the page as text. `dir` is the folder that holds `help/`, which for this package is `FeectingDeva.info().dir`. The pages are `main`, `corpus`, and `main:license`. The tests check that the main and corpus headings are there and that the license page carries this package's VLA uid and hash tiers.

## Inside Feecting Deva

| Name | Kind | What it does |
| --- | --- | --- |
| `parse` | method | Parses Feecting text and runs the talk tasks. |
| `get` | method | Fetches a remote Feecting script and parses it. |
| `tasks`, `processor` | func | Run the talk events of a parsed script and fill in the answers. |
| `get` | func | Fetches the URL with `needle` and parses the response. |
| `translate`, `process` | utils | Each returns its input trimmed. |
| `parse` | util | The parser from `_parse.js`. |
| `onReady` | lifecycle | Reads `this.info().VLA` and prompts `🏄 Feecting Deva Ready > VLA:70910325829345493030`. |
| `onError` | lifecycle | Prompts `💣 ERROR!` and rejects with the error. |

The `vars` in `package.json` hold the prompt `messages`, `talking` (false), an empty `jobs` object, an empty `ask.history` array, and an empty `context` object. `listeners`, `modules`, and `devas` in `index.js` start as empty objects.

`uid()`, `info()`, `agent()`, `status()`, and `help()` are Deva Core methods. `uid()` returns an id with `md5`, `sha256`, and `sha512` hash tiers, and a `fingerprint` that is the sha256 of `license`, `client`, `agent`, `machine`, and `core_hash`. `info()` returns the package info. `agent()` returns the Feecting Deva agent, whose key is `feecting`.

## Testing

```bash
npm test
```

The `test` script is `node --test`. The tests build a stub client in code from the core VLA in `@indra.ai/deva/package.json` and the VLA in this package's `package.json`, so no client file is needed. They use only `node:test` and `node:assert/strict`. `index.test.js` runs 13 tests. They cover:

- feecting builds as a Deva and waits offline before init
- feecting data has no placeholders left
- feecting comes online and walks to ready
- feecting info and agent match the package
- feecting utils translate and process answer with trimmed text
- `methods.parse` turns headings and line labels into html
- `methods.parse` reads a variable line into `data.vars`
- `methods.parse` fills the profile placeholders
- `methods.parse` answers no packet when the packet or its text is missing
- a question to `#feecting parse` returns the parsed html
- feecting help pages match the files and carry the package license
- feecting stops through the full chain
- feecting refuses to start with a bad agent VLA

The refusal test loads a fresh Feecting Deva instance so it starts from a clean state.

## Files

| File | What it holds |
| --- | --- |
| `index.js` | The Feecting Deva: utils, the `tasks`, `processor`, and `get` functions, the `parse` and `get` methods, and the `onReady` and `onError` hooks. |
| `_parse.js` | The Feecting parser: variables, placeholders, talk lines, and the HTML formatting. |
| `package.json` | Package info, the package VLA, and the agent and vars data under `data`. |
| `help/main.feecting` | The main help page and the license block. |
| `help/corpus.feecting` | The help corpus. |
| `index.test.js` | The tests. |
| `assets/` | The emoji, avatar, background and image files. |
| `LICENSE.md` | The license. |

Copyright ©2000-2026 Quinn Michaels; All rights reserved.  
Owner Signature Required For Lawful Use.  
Distributed under VLA:70910325829345493030 LICENSE.md  
Sunday, December 6, 2026 - 6:22:22 AM
