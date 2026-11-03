// The streaming block stays in display history and is excluded from provider requests.
import { describe, test, expect, beforeEach } from 'bun:test';
import { ConversationManager } from '../../core/conversation';
import { RuntimeEventBus } from '@/runtime/index.ts';
import { createTestConfigManager } from '../helpers/test-managers.ts';


// ---------------------------------------------------------------------------
// ConversationManager streaming block lifecycle
// ---------------------------------------------------------------------------

describe('ConversationManager streaming block lifecycle', () => {
  let cm: ConversationManager;

  beforeEach(async () => {
    cm = new ConversationManager(() => 80, createTestConfigManager());
  });

  test('startStreamingBlock adds an empty assistant message to display history only', async () => {
    cm.addUserMessage('hello');
    cm.startStreamingBlock();
    const msgs = cm.getMessageSnapshot();
    // user + the streaming placeholder
    expect(msgs).toHaveLength(2);
    expect(msgs[1]).toMatchObject({ role: 'assistant', content: '' });
    expect(cm.getMessagesForLLM()).toEqual([{ role: 'user', content: 'hello' }]);
  });

  test('updateStreamingBlock updates the last assistant message content', async () => {
    cm.startStreamingBlock();
    cm.updateStreamingBlock('hello');
    const msgs = cm.getMessageSnapshot();
    expect(msgs[0]).toMatchObject({ role: 'assistant', content: 'hello' });
    expect(cm.getMessagesForLLM()).toEqual([]);
  });

  test('updateStreamingBlock replaces content on each call (accumulated from caller)', async () => {
    cm.startStreamingBlock();
    cm.updateStreamingBlock('hel');
    cm.updateStreamingBlock('hello world');
    const msgs = cm.getMessageSnapshot();
    expect(msgs[0]?.content).toBe('hello world');
    expect(cm.getMessagesForLLM()).toEqual([]);
  });

  test('finalizeStreamingBlock removes the streaming placeholder', async () => {
    cm.addUserMessage('hi');
    cm.startStreamingBlock();
    expect(cm.getMessageSnapshot()).toHaveLength(2);
    expect(cm.getMessagesForLLM()).toHaveLength(1);
    cm.finalizeStreamingBlock();
    // Only the user message remains, placeholder removed
    expect(cm.getMessageSnapshot()).toHaveLength(1);
    expect(cm.getMessagesForLLM()).toHaveLength(1);
  });

  test('full sequence: start -> multiple updates -> finalize -> addAssistantMessage', async () => {
    cm.addUserMessage('question');
    cm.startStreamingBlock();
    cm.updateStreamingBlock('part ');
    cm.updateStreamingBlock('part one ');
    cm.updateStreamingBlock('part one two');
    cm.finalizeStreamingBlock();
    // Add the actual final message that orchestrator would add
    cm.addAssistantMessage('part one two');

    const msgs = cm.getMessagesForLLM();
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toMatchObject({ role: 'user', content: 'question' });
    expect(msgs[1]).toMatchObject({ role: 'assistant', content: 'part one two' });
  });

  test('startStreamingBlock when no messages adds assistant placeholder as first message', async () => {
    cm.startStreamingBlock();
    const msgs = cm.getMessageSnapshot();
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatchObject({ role: 'assistant', content: '' });
    expect(cm.getMessagesForLLM()).toEqual([]);
  });

  test('finalizeStreamingBlock only removes the last assistant message', async () => {
    cm.addAssistantMessage('previous response');
    cm.addUserMessage('follow-up');
    cm.startStreamingBlock();
    cm.finalizeStreamingBlock();
    const msgs = cm.getMessagesForLLM();
    // Previous assistant and user remain; placeholder removed
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toMatchObject({ role: 'assistant', content: 'previous response' });
    expect(msgs[1]).toMatchObject({ role: 'user', content: 'follow-up' });
  });
});

// ---------------------------------------------------------------------------
// RuntimeEventBus stream event emission
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Abort during streaming: orchestrator cleanup
// ---------------------------------------------------------------------------
