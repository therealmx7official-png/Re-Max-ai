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
  getModeLabel,
  getModeShortLabel,
  getModelLabel,
  getModelShortLabel,
  isOpenAiModelId,
  isValidEmail,
  isValidExternalUrl,
  parseMarkdownBlocks,
  renameConversation,
} from './chatLogic';
import { classifyGeminiError, extractSourcesFromSteps, resolveSearchStatus } from '../../server/gemini';
import {
  buildRemaxIdentityInstructions,
  buildVoiceInstructions,
  classifyOpenAiError,
  extractOpenAiSourcesFromResponse,
  isOpenAiModel,
  normalizeMode,
  parseAndValidateImageBase64,
  resolveOpenAiModelForMode,
  sanitizeProviderMessage,
  supportsReasoningEffort,
  validateImageSize,
} from '../../server/openai';
import { SlidingWindowRateLimiter } from '../../server/rateLimit';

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

test('OpenAI model helpers, citation extraction, and error classification work safely', () => {
  assert.equal(isOpenAiModel('gpt-4.1'), true);
  assert.equal(isOpenAiModel('gpt-6-luna'), true);
  assert.equal(isOpenAiModel('gpt-6.2-sol'), true);
  assert.equal(isOpenAiModel('gemini-helium'), false);
  assert.equal(isOpenAiModelId('gpt-4.1'), true);
  assert.equal(isOpenAiModelId('gpt-6.2-sol'), true);
  assert.equal(supportsReasoningEffort('gpt-4.1'), false);
  assert.equal(supportsReasoningEffort('gpt-4o'), false);
  assert.equal(supportsReasoningEffort('gpt-6-luna'), true);
  assert.equal(supportsReasoningEffort('o3-mini'), true);
  assert.equal(
    sanitizeProviderMessage('Incorrect API key provided: sk-proj-abc1234567890xyz'),
    'Incorrect API key provided: [REDACTED_KEY]'
  );
  assert.equal(
    sanitizeProviderMessage('Incorrect API key provided: dummyvalue. Check account.'),
    'Incorrect API key provided: [REDACTED_KEY]. Check account.'
  );
  assert.equal(getModelLabel('gpt-4.1'), 'GPT-4.1');
  assert.equal(getModelLabel('gpt-6-luna'), 'Fast');
  assert.equal(getModelShortLabel('gpt-6.2-sol'), 'Advanced');
  assert.equal(getModelShortLabel('gemini-3.5-flash-lite'), 'Standard');
  const prevQuick = process.env['OPENAI_QUICK_MODEL'];
  process.env['OPENAI_QUICK_MODEL'] = '1216';
  assert.equal(resolveOpenAiModelForMode('quick'), 'gpt-4.1');
  if (prevQuick === undefined) delete process.env['OPENAI_QUICK_MODEL'];
  else process.env['OPENAI_QUICK_MODEL'] = prevQuick;
  assert.equal(getModeLabel('quick'), 'Quick');
  assert.equal(getModeLabel('think'), 'Think');
  assert.equal(getModeLabel('research'), 'Deep Research');
  assert.equal(getModeShortLabel('research'), 'Research');
  assert.equal(normalizeMode('invalid'), 'quick');
  assert.equal(normalizeMode('think'), 'think');

  const sampleText = 'OpenAI Responses API supports built-in web search citations.';
  const sources = extractOpenAiSourcesFromResponse(
    {
      output: [
        {
          type: 'message',
          content: [
            {
              type: 'output_text',
              text: sampleText,
              annotations: [
                {
                  type: 'url_citation',
                  url: 'https://platform.openai.com/docs/guides/tools-web-search',
                  title: 'OpenAI Web Search Guide',
                  start_index: 0,
                  end_index: 20,
                },
                {
                  type: 'url_citation',
                  url: 'javascript:alert(1)',
                  title: 'Unsafe',
                },
              ],
            },
          ],
        },
      ],
    },
    sampleText
  );
  assert.equal(sources.length, 1);
  assert.equal(sources[0].domain, 'platform.openai.com');

  const authErr = classifyOpenAiError(401, 'Incorrect API key provided', false);
  assert.equal(authErr.code, 'AUTH_ERROR');
  assert.equal(authErr.retryable, false);

  const rateErr = classifyOpenAiError(429, 'insufficient_quota', true);
  assert.equal(rateErr.code, 'RATE_LIMIT');
  assert.equal(rateErr.retryable, true);

  const timeoutErr = classifyOpenAiError(undefined, 'OpenAI web search timed out', true);
  assert.equal(timeoutErr.code, 'SEARCH_UNAVAILABLE');
});

test('REMAXai identity prompt, research structure, and voice instructions follow rules', () => {
  const quick = buildRemaxIdentityInstructions('balanced', 'quick', false);
  assert.ok(quick.includes("I'm REMAXai, an AI assistant."));
  assert.ok(quick.includes('Mode: QUICK.'));

  const think = buildRemaxIdentityInstructions('technical', 'think', false);
  assert.ok(think.includes('Mode: THINK.'));

  const research = buildRemaxIdentityInstructions('detailed', 'research', true);
  assert.ok(research.includes('## Research Objective'));
  assert.ok(research.includes('## Research Plan'));
  assert.ok(research.includes('## Evidence Comparison'));
  assert.ok(research.includes('## Conflicting Information'));
  assert.ok(research.includes('## Source Dates & Recency'));
  assert.ok(research.includes('## Limitations & Uncertainty'));
  assert.ok(research.includes('## Final Conclusion'));
  assert.ok(research.includes('## Sources'));

  const bnVoice = buildVoiceInstructions('bn');
  assert.ok(bnVoice.includes('Bangla'));
  assert.ok(bnVoice.includes("I'm REMAXai, an AI assistant."));
});

test('image upload validation and rate limiter enforce safety bounds', () => {
  const tinyPng = 'data:image/png;base64,iVBORw0KGgo=';
  const parsed = parseAndValidateImageBase64(tinyPng);
  assert.ok(parsed);
  assert.equal(parsed.mimeType, 'image/png');
  assert.equal(parsed.extension, 'png');

  assert.equal(parseAndValidateImageBase64('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(parseAndValidateImageBase64('data:text/html;base64,PGh0bWw+'), null);
  assert.equal(parseAndValidateImageBase64('not-base64!!!'), null);
  assert.equal(validateImageSize('1024x1536'), '1024x1536');
  assert.equal(validateImageSize('9999x9999'), '1024x1024');

  const limiter = new SlidingWindowRateLimiter();
  const rule = { windowMs: 1000, maxRequests: 2 };
  assert.equal(limiter.check('ip1', rule, 100).allowed, true);
  assert.equal(limiter.check('ip1', rule, 200).allowed, true);
  const blocked = limiter.check('ip1', rule, 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(limiter.check('ip1', rule, 1200).allowed, true);
});
