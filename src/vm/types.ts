export type RegisterIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Opcode =
  | 'NOP'
  | 'MOV'
  | 'LOAD'
  | 'STORE'
  | 'PUSH'
  | 'POP'
  | 'ADD'
  | 'SUB'
  | 'MUL'
  | 'DIV'
  | 'MOD'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'SHL'
  | 'SHR'
  | 'CMP'
  | 'JMP'
  | 'JZ'
  | 'JNZ'
  | 'JLT'
  | 'JGT'
  | 'JLE'
  | 'JGE'
  | 'CALL'
  | 'RET'
  | 'OUT'
  | 'OUTC'
  | 'HALT';

export type Operand =
  | { kind: 'reg'; reg: RegisterIndex }
  | { kind: 'imm'; value: number }
  | { kind: 'mem'; base?: RegisterIndex; offset: number }
  | { kind: 'label'; name: string; resolvedAddress?: number };

export interface AssembledInstruction {
  address: number;
  lineNumber: number; // 1-indexed source line
  rawText: string;
  opcode: Opcode;
  operands: Operand[];
  bytecodeWord: number; // 32-bit unsigned encoded instruction
  bytecodeHex: string;  // e.g. "0x06020001"
  labelHere?: string;
}

export interface Diagnostic {
  lineNumber: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface AssemblyResult {
  success: boolean;
  instructions: AssembledInstruction[];
  labels: Record<string, number>;
  diagnostics: Diagnostic[];
  sourceLines: string[];
  lineToAddress: Record<number, number>;
}

export type VMStatus = 'ready' | 'running' | 'paused' | 'breakpoint' | 'halted' | 'fault';

export interface CallFrame {
  returnAddress: number;
  targetLabel: string;
  entryAddress: number;
  savedFP: number;
}

export interface TraceEntry {
  cycle: number;
  pc: number;
  lineNumber: number;
  instructionText: string;
  effectSummary: string;
  zf: boolean;
  nf: boolean;
}

export interface VMSnapshot {
  registers: number[]; // 8 x 32-bit signed integers (R0..R7)
  pc: number;
  sp: number;
  fp: number;
  zf: boolean;
  nf: boolean;
  memory: number[]; // 64 x 32-bit signed words
  operandStack: number[];
  callStack: CallFrame[];
  output: string[];
  charOutput: string;
  cycle: number;
  status: VMStatus;
  faultMessage: string | null;
  lastChangedReg: number | null;
  lastChangedMem: number | null;
  lastReadMem: number | null;
}

export interface VMState extends VMSnapshot {
  trace: TraceEntry[];
  history: VMSnapshot[];
}

export interface IRPreset {
  id: string;
  title: string;
  category: 'Recursion' | 'Iteration' | 'Memory & Arrays' | 'Algorithms';
  summary: string;
  expectedOutput: string;
  code: string;
}

export interface MiniLangPreset {
  id: string;
  title: string;
  summary: string;
  code: string;
}
