"use strict"
// Feecting Deva Test File
// Copyright ©2000-2026 Quinn Michaels; All rights reserved.  
// Owner Signature Required For Lawful Use.  
// Distributed under VLA:70910325829345493030 LICENSE.md  
// Sunday, December 6, 2026 - 6:22:22 AM PST

// run with: npm test
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import Deva from '@indra.ai/deva';
import core from '@indra.ai/deva/package.json' with {type:'json'};
import pkg from './package.json' with {type:'json'};
import FEECTING from './index.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const STAGES = ['start', 'enter', 'done', 'ready'];
const TIERS = ['md5', 'sha256', 'sha512'];
const PLACEHOLDER = /::[a-z-]+::|\{\{profile\.[a-z]+\}\}/;

// stub client built in code: the core VLA for the core check and the agent VLA for Feecting Deva.
const client = (agentVLA = pkg.VLA) => ({
	id: '00000000000000000000',
	key: 'client',
	VLA: structuredClone(core.VLA),
	prompt: {
		emoji: '🧪',
		text: 'client',
		colors: {
			label: {R: 2, G: 229, B: 77},
			text: {R: 2, G: 229, B: 77},
		},
	},
	profile: {
		id: '00000000000000000000',
		name: 'Test Client',
		describe: 'Test client for Feecting Deva',
		lang: 'en',
		locale: 'en-US',
		currency: 'USD',
	},
	features: {
		license: {
			concerns: [],
			global: [],
			devas: {
				feecting: structuredClone(agentVLA),
			},
		},
	},
});

// packet for methods.parse, built the way core hands a question to the method.
const packet = (text, params = ['parse']) => ({
	id: FEECTING.uid(),
	q: {
		text,
		meta: {params},
		client: client(),
		agent: FEECTING.agent(),
		data: {vars: {}},
	},
});

after(async () => {
	if (FEECTING._active) await FEECTING.stop();
});

test('feecting builds as a Deva and waits offline before init', async () => {
	assert.ok(FEECTING instanceof Deva, 'the export is a Deva');
	assert.equal(await FEECTING.stop(), FEECTING._messages.offline, 'stop before init answers offline');
});

test('feecting data has no placeholders left', () => {
	assert.doesNotMatch(JSON.stringify(pkg.data), PLACEHOLDER, 'package.json data');
	assert.doesNotMatch(JSON.stringify(pkg.VLA), PLACEHOLDER, 'package.json VLA');
	assert.doesNotMatch(pkg.copyright, PLACEHOLDER, 'package.json copyright');
});

test('feecting comes online and walks to ready', async () => {
	const prompts = [];
	FEECTING.listen('devacore:prompt', packet => prompts.push(packet.text));
	const data = await FEECTING.init(client());
	for (const k of STAGES) assert.equal(typeof data[k], 'number', `${k} timestamp`);
	assert.ok(data.start <= data.enter && data.enter <= data.done && data.done <= data.ready, 'stages in order');
	assert.equal(typeof data.id.uid, 'string', 'uid');
	for (const t of TIERS) assert.equal(typeof data[t], 'string', `${t} hash`);
	assert.ok(prompts.includes(`${FEECTING.vars.messages.ready} > VLA:${pkg.VLA.uid}`), 'onReady prompts the ready message');
	assert.ok(FEECTING._active, 'the Deva is active');
});

test('feecting info and agent match the package', () => {
	const info = FEECTING.info();
	assert.equal(info.name, '@indra.ai/deva.feecting');
	assert.equal(info.version, pkg.version);
	assert.equal(info.id, pkg.id);
	assert.equal(info.VLA.uid, pkg.VLA.uid);
	const agent = FEECTING.agent();
	assert.equal(agent.key, 'feecting');
	assert.equal(agent.profile.name, 'Feecting Deva');
	assert.equal(agent.profile.owner, 'Quinn Michaels');
});

test('feecting utils translate and process answer with trimmed text', () => {
	assert.equal(FEECTING.utils.translate('  hello  '), 'hello');
	assert.equal(FEECTING.utils.process('  hello  '), 'hello');
	assert.equal(typeof FEECTING.utils.parse, 'function', 'utils.parse is the parser');
});

test('methods.parse turns headings and line labels into html', async () => {
	const out = await FEECTING.methods.parse(packet('# Title\n## Sub\np: hello there\nname: Quinn'));
	assert.equal(out.text, '# Title\n## Sub\np: hello there\nname: Quinn', 'the feecting text comes back as written');
	assert.equal(out.html, '<h1>Title</h1>\n<h2>Sub</h2>\n<p>hello there</p>\n<div class="item name"><span class="label">name</span><span class="value">Quinn</span></div>');
	assert.deepEqual(out.data.talk, [], 'no talk events');
	assert.deepEqual(out.data.vars, {}, 'no vars');
	assert.equal(typeof out.data.id.uid, 'string', 'data.id is the packet id');
});

test('methods.parse reads a variable line into data.vars', async () => {
	const out = await FEECTING.methods.parse(packet('text here\n#color = red'));
	assert.deepEqual(out.data.vars.color, {type: '#', name: 'color', value: 'red'});
	assert.equal(out.text, 'text here\nvar[#color]:red\r', 'the variable line is rewritten as a var label');
	assert.match(out.html, /^<section class="cover" style="--browser-item-color: red">/, 'the color var sets the cover style');
});

test('methods.parse fills the profile placeholders', async () => {
	const out = await FEECTING.methods.parse(packet('# {{profile.name}}\ncopyright: {{profile.copyright}}'));
	assert.ok(out.text.startsWith(`# ${pkg.data.agent.profile.name}\n`), 'profile.name is filled in');
	assert.ok(out.text.endsWith(`copyright: ${pkg.data.agent.profile.copyright}`), 'profile.copyright is filled in');
});

test('methods.parse answers no packet when the packet or its text is missing', async () => {
	assert.equal(await FEECTING.methods.parse(), FEECTING._messages.nopacket, 'no packet');
	assert.equal(await FEECTING.methods.parse({id: FEECTING.uid(), q: {}}), FEECTING._messages.nopacket, 'packet with no text');
});

test('a question to #feecting parse returns the parsed html', async () => {
	const answer = await FEECTING.question('#feecting parse # Hello');
	assert.equal(answer.a.text, '# Hello');
	assert.equal(answer.a.html, '<h1>Hello</h1>');
});

test('feecting help pages match the files and carry the package license', async () => {
	const main = await FEECTING.help('main', DIR);
	assert.match(main, /^# \{\{profile\.name\}\}$/m, 'main help heading as in help/main.feecting');
	assert.match(main, /^#bg = \{\{profile\.background\}\}$/m, 'main help uses profile.background');
	const corpus = await FEECTING.help('corpus', DIR);
	assert.match(corpus, /^# \{\{profile\.name\}\}$/m, 'corpus help heading');
	const license = await FEECTING.help('main:license', DIR);
	assert.match(license, new RegExp(`^\\s*uid: ${pkg.VLA.uid}$`, 'm'), 'license uid');
	for (const t of TIERS) assert.ok(license.includes(`${t}: ${pkg.VLA[t]}`), `${t} hash in the license help`);
});

test('feecting stops through the full chain', async () => {
	const data = await FEECTING.stop();
	assert.equal(data.key, 'shutdown', 'the chain ends on shutdown');
	assert.equal(data.value, 'feecting');
	assert.equal(FEECTING._active, false, 'the Deva is offline after stop');
});

// the refusal check loads a fresh Feecting Deva instance from the same file, so it starts from a clean state.
test('feecting refuses to start with a bad agent VLA', async () => {
	const {default: REFUSE} = await import('./index.js?refuse');
	const prompts = [];
	REFUSE.listen('devacore:prompt', packet => prompts.push(packet.text));
	const result = await REFUSE.init(client({uid: 'bad'}));
	assert.equal(result, REFUSE._messages.checkVLA, 'init answers with the invalid VLA message');
	assert.ok(prompts.includes(REFUSE._messages.checkVLA), 'core prompts the invalid VLA message');
	assert.equal(REFUSE._active, false, 'the Deva stays offline');
});
