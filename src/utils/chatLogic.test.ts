import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApiPayloadMessages,
  createConversation,
  createMessage,
  deduplicateSources,
  deleteConversation,
  deriveChatTitle,
  filterConversations,
  isValidEmail,
  isValidExternalUrl,
  parseMarkdownBlocks,
  renameConversation,
} from './chatLogic';
import { classifyGeminiError, extractSourcesFromSteps, resolveSearchStatus } from '../../server/gemini';

test('deriveChatTitle trims and truncates cleanly', () => {
  assert.equal(deriveChatTitle('   Hello   world  '), 'Hello world');
  assert.equal(deriveChatTitle(''), 'New Chat');
  const long = 'Explain the full architecture of Server-Sent Events in Express and React applications';
  const result = deriveChatTitle(long);
  assert.ok(result.endsWith('…'));
  assert.ok(result.length <= 45);
});

test('renameConversation and deleteConversation update state cleanly', () => {
  const c1 = createConversation(false);
  const c2 = createConversation(true);
  const renamed = renameConversation([c1, c2], c1.id, '  API Research Notes  ');
  assert.equal(renamed.find((c) => c.id === c1.id)?.title, 'API Research Notes');
  assert.equal(renamed.find((c) => c.id === c2.id)?.title, 'New Chat');

  // Empty rename is ignored
  assert.equal(renameConversation(renamed, c1.id, '   ')[0].title, 'API Research Notes');

  const deleted = deleteConversation(renamed, c1.id);
  assert.equal(deleted.length, 1);
  assert.equal(deleted[0].id, c2.id);
});

test('filterConversations matches both title and message content', () => {
  const c1 = createConversation(false);
  c1.title = 'TypeScript Hooks';
  c1.messages.push(createMessage('user', 'How do I debounce search?'));
  c1.updatedAt = 200;

  const c2 = createConversation(true);
  c2.title = 'Weekly Planning';
  c2.messages.push(createMessage('assistant', 'Here is a PostgreSQL comparison guide.'));
  c2.updatedAt = 100;

  assert.equal(filterConversations([c2, c1], '').map((c) => c.id)[0], c1.id);
  assert.deepEqual(
    filterConversations([c1, c2], 'postgresql').map((c) => c.id),
    [c2.id]
  );
  assert.deepEqual(
    filterConversations([c1, c2], 'hooks').map((c) => c.id),
    [c1.id]
  );
  assert.equal(filterConversations([c1, c2], 'nonexistent').length, 0);
});

test('URL and email validators reject unsafe schemes and invalid formats', () => {
  assert.equal(isValidExternalUrl('https://example.com/docs'), true);
  assert.equal(isValidExternalUrl('http://example.org'), true);
  assert.equal(isValidExternalUrl('javascript:alert(1)'), false);
  assert.equal(isValidExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidExternalUrl('not-a-url'), false);

  assert.equal(isValidEmail('dev@mx7.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('deduplicateSources filters unsafe and duplicate URLs', () => {
  const result = deduplicateSources([
    { id: '1', title: 'A', url: 'https://a.com', domain: 'a.com', snippet: '' },
    { id: '2', title: 'A dup', url: 'https://a.com', domain: 'a.com', snippet: '' },
    { id: '3', title: 'Bad', url: 'javascript:void(0)', domain: '', snippet: '' },
    { id: '4', title: 'B', url: 'https://b.com', domain: 'b.com', snippet: 'snippet' },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].url, 'https://a.com');
  assert.equal(result[1].url, 'https://b.com');
});

test('parseMarkdownBlocks parses headings, code blocks, lists, and paragraphs', () => {
  const md = `# Overview\n\nSome **bold** text.\n\n- First\n- Second\n\n\`\`\`ts\nconst x = 1;\n\`\`\``;
  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'ul');
  if (blocks[2].type === 'ul') {
    assert.deepEqual(blocks[2].items, ['First', 'Second']);
  }
  assert.equal(blocks[3].type, 'code');
  if (blocks[3].type === 'code') {
    assert.equal(blocks[3].language, 'ts');
    assert.equal(blocks[3].content, 'const x = 1;');
  }
});

test('buildApiPayloadMessages excludes failed error messages', () => {
  const msgs = [
    createMessage('user', 'Hi'),
    createMessage('assistant', 'Error text', {
      error: { code: 'RATE_LIMIT', message: 'limit', retryable: true },
    }),
    createMessage('assistant', 'Real reply'),
    createMessage('user', 'Follow up'),
  ];
  const payload = buildApiPayloadMessages(msgs);
  assert.equal(payload.length, 3);
  assert.equal(payload[1].content, 'Real reply');
});

test('extractSourcesFromSteps extracts grounded url_citations safely', () => {
  const text = 'According to the official Node docs, node:test ships built in.';
  const sources = extractSourcesFromSteps(
    [
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'url_citation',
                url: 'https://nodejs.org/api/test.html',
                title: 'Node.js Test Runner',
                start_index: 17,
                end_index: 35,
              },
              {
                type: 'url_citation',
                url: 'javascript:alert(1)',
                title: 'Bad',
              },
            ],
          },
        ],
      },
    ],
    text
  );
  assert.equal(sources.length, 1);
  assert.equal(sources[0].domain, 'nodejs.org');
  assert.equal(sources[0].title, 'Node.js Test Runner');
  assert.ok(sources[0].snippet.includes('Node docs'));

  const statusUsed = resolveSearchStatus(true, sources);
  assert.equal(statusUsed.searchStatus, 'used');

  const statusNone = resolveSearchStatus(true, []);
  assert.equal(statusNone.searchStatus, 'no_results');
});

test('classifyGeminiError returns clear actionable error classifications', () => {
  const rate = classifyGeminiError(new Error('429 RESOURCE_EXHAUSTED quota exceeded'), false);
  assert.equal(rate.status, 429);
  assert.equal(rate.code, 'RATE_LIMIT');
  assert.equal(rate.retryable, true);

  const auth = classifyGeminiError(new Error('API_KEY_INVALID'), false);
  assert.equal(auth.status, 403);
  assert.equal(auth.code, 'AUTH_ERROR');
  assert.equal(auth.retryable, false);

  const searchErr = classifyGeminiError(new Error('google_search tool not supported'), true);
  assert.equal(searchErr.code, 'SEARCH_UNAVAILABLE');
});
