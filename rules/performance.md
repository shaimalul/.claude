# Performance Optimization

## Strategic Compaction

At a phase boundary, the first yes wins:

1. Continue in this chat if the next phase needs this one verbatim and room remains
2. Start a new chat if nothing here matters beyond what artifacts already hold
3. Dispatch a subagent if the next task runs unattended
4. Otherwise `/compact`, with an instruction naming the next phase

Mid-phase: continue, or split the rest into subagents. Never compact mid-phase; the agent loses the thread.
