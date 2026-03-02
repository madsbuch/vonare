export const vonareAbi = [
  // Registration
  {
    type: "function",
    name: "register",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "registerMatcher",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },

  // Buffer management
  {
    type: "function",
    name: "pushLead",
    inputs: [
      { name: "to", type: "address" },
      { name: "lead", type: "address" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },

  // Swiping
  {
    type: "function",
    name: "swipeRight",
    inputs: [{ name: "matcher", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "swipeLeft",
    inputs: [{ name: "matcher", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },

  // View functions
  {
    type: "function",
    name: "isParticipant",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isMatcher",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "bufferSize",
    inputs: [
      { name: "matcher", type: "address" },
      { name: "to", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getBuffer",
    inputs: [
      { name: "matcher", type: "address" },
      { name: "to", type: "address" },
    ],
    outputs: [{ name: "", type: "address[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "swipeFee",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "matcherFeePercent",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "bufferCap",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "usdc",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "treasury",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },

  // Events
  {
    type: "event",
    name: "Registered",
    inputs: [{ name: "participant", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "MatcherRegistered",
    inputs: [{ name: "matcher", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "LeadPushed",
    inputs: [
      { name: "matcher", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "lead", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "SwipedRight",
    inputs: [
      { name: "matcher", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "lead", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "SwipedLeft",
    inputs: [
      { name: "matcher", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "lead", type: "address", indexed: true },
    ],
  },

  // Errors
  { type: "error", name: "AlreadyRegistered", inputs: [] },
  { type: "error", name: "NotRegistered", inputs: [] },
  { type: "error", name: "NotMatcher", inputs: [] },
  { type: "error", name: "BufferFull", inputs: [] },
  { type: "error", name: "BufferEmpty", inputs: [] },
  { type: "error", name: "LeadNotRegistered", inputs: [] },
] as const;

export const erc20Abi = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "mint",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
] as const;
