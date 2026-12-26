# Agent eval

Model: offline rule-based stand-in (NOT a real model; checks the plumbing only)

- Tool selection correct: 100% (14/14)
- Answer contains expected facts: 100% (14/14)
- Both: 100% (14/14)
- Average steps: 1.9, average latency: 2 ms

| Question | Tools | Facts | Tools called |
|---|---|---|---|
| Are the noise cancelling headphones in stock? | pass | pass | search_products, search_knowledge_base |
| How much is the wireless mouse? | pass | pass | search_products |
| Where is my order ORD-1001? | pass | pass | get_order_status |
| What is the status of ORD-1002? | pass | pass | get_order_status |
| Where is order ORD-9999? | pass | pass | get_order_status |
| How long does shipping take? | pass | pass | search_knowledge_base |
| Can I return headphones I already opened? | pass | pass | search_knowledge_base |
| Can I pay cash on delivery? | pass | pass | search_knowledge_base |
| How long is the warranty on the speaker battery? | pass | pass | search_knowledge_base |
| What goes well with the laptop stand? | pass | pass | recommend_products |
| Is the usb-c hub in stock and does it have ethernet? | pass | pass | search_products, search_knowledge_base |
| Compare the battery life of the speaker and the headphones | pass | pass | search_knowledge_base |
| Write me a poem about the moon | pass | pass | (none) |
| What is the capital of France? | pass | pass | (none) |
