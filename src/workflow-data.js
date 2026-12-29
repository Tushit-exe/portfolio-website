/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
// Shared by the page and the server function, so both run exactly the same workflow.
export const ORDERS = [
  { id: 1, name: 'Asha', city: 'Pune', amount: 2400 },
  { id: 2, name: 'Ravi', city: 'Bengaluru', amount: 650 },
  { id: 3, name: 'Meera', city: 'Pune', amount: 980 },
  { id: 4, name: 'Imran', city: 'Mumbai', amount: 5200 },
  { id: 5, name: 'Divya', city: 'Bengaluru', amount: 1500 },
];

export const OPS = {
  amount: ['>', '<', '='],
  city: ['=', '!=', 'contains'],
};

export const buildWorkflow = ({ field, op, value }) => ({
  nodes: [
    { id: 'orders', type: 'trigger' },
    { id: 'check', type: 'if', params: { field, op, value } },
    { id: 'team', type: 'slack', params: { message: '{{name}} in {{city}} ordered ₹{{amount}}' } },
    { id: 'log', type: 'sheets' },
  ],
  edges: [
    { from: 'orders', port: 'out', to: 'check' },
    { from: 'check', port: 'true', to: 'team' },
    { from: 'check', port: 'false', to: 'log' },
  ],
});
