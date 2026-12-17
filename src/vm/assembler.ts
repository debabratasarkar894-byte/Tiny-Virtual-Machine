import { OPCODE_ALIASES, OPCODE_MAP } from './isa';
import {
  AssembledInstruction,
  AssemblyResult,
  Diagnostic,
  Opcode,
  Operand,
  RegisterIndex,
} from './types';

function parseRegister(token: string): RegisterIndex | null {
  const upper = token.trim().toUpperCase();
  if (/^R[0-7]$/.test(upper)) {
    return Number(upper.slice(1)) as RegisterIndex;
  }
  return null;
}

function parseInteger(token: string): number | null {
  const clean = token.trim().replace(/^#/, '');
  if (/^-?0x[0-9a-fA-F]+$/i.test(clean)) {
    const sign = clean.startsWith('-') ? -1 : 1;
    const hex = clean.replace(/^-?0x/i, '');
    return sign * parseInt(hex, 16);
  }
  if (/^-?\d+$/.test(clean)) {
    return parseInt(clean, 10);
  }
  return null;
}

function parseMemoryOperand(token: string): Operand | null {
  const trimmed = token.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    return null;
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return null;

  // [addr]
  const direct = parseInteger(inner);
  if (direct !== null) {
    return { kind: 'mem', offset: direct };
  }

  // [R0]
  const regOnly = parseRegister(inner);
  if (regOnly !== null) {
    return { kind: 'mem', base: regOnly, offset: 0 };
  }

  // [R0 + 4] or [R0 - 2]
  const match = inner.match(/^(R[0-7])\s*([+-])\s*(.+)$/i);
  if (match) {
    const base = parseRegister(match[1]);
    const op = match[2];
    const num = parseInteger(match[3]);
    if (base !== null && num !== null) {
      return {
        kind: 'mem',
        base,
        offset: op === '-' ? -num : num,
      };
    }
  }

  return null;
}

function splitOperands(rest: string): string[] {
  const parts: string[] = [];
  let current = '';
  let inBrackets = false;

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === '[') inBrackets = true;
    if (ch === ']') inBrackets = false;
    if (ch === ',' && !inBrackets) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) {
    parts.push(current.trim());
  }
  return parts;
}

function stripComment(line: string): string {
  let out = '';
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ';') break;
    if (line[i] === '/' && line[i + 1] === '/') break;
    out += line[i];
  }
  return out.trim();
}

function encodeBytecode(opcode: Opcode, operands: Operand[]): number {
  const spec = OPCODE_MAP[opcode];
  const opByte = (spec?.codeByte ?? 0) & 0xff;

  let b1 = 0;
  let b2 = 0;
  let imm16 = 0;

  if (operands[0]) {
    if (operands[0].kind === 'reg') {
      b1 = operands[0].reg & 0x0f;
    } else if (operands[0].kind === 'label') {
      imm16 = (operands[0].resolvedAddress ?? 0) & 0xffff;
    } else if (operands[0].kind === 'imm') {
      imm16 = operands[0].value & 0xffff;
    }
  }

  if (operands[1]) {
    if (operands[1].kind === 'reg') {
      b2 = operands[1].reg & 0x0f;
    } else if (operands[1].kind === 'imm') {
      b1 |= 0x8; // immediate mode bit in nibble
      imm16 = operands[1].value & 0xffff;
    } else if (operands[1].kind === 'mem') {
      b2 = operands[1].base !== undefined ? operands[1].base & 0x0f : 0xf;
      imm16 = operands[1].offset & 0xffff;
    }
  }

  if (operands[2]) {
    if (operands[2].kind === 'reg') {
      imm16 = operands[2].reg & 0x0f;
    } else if (operands[2].kind === 'imm') {
      b2 |= 0x8;
      imm16 = operands[2].value & 0xffff;
    }
  }

  const word = ((opByte << 24) | ((b1 & 0x0f) << 20) | ((b2 & 0x0f) << 16) | (imm16 & 0xffff)) >>> 0;
  return word;
}

export function assembleIR(source: string): AssemblyResult {
  const sourceLines = source.split(/\r?\n/);
  const labels: Record<string, number> = {};
  const diagnostics: Diagnostic[] = [];
  const lineToAddress: Record<number, number> = {};

  interface PendingLine {
    address: number;
    lineNumber: number;
    rawText: string;
    opcodeRaw: string;
    operandTokens: string[];
    labelHere?: string;
  }

  const pending: PendingLine[] = [];
  let currentLabelForNext: string | undefined;

  // Pass 1: collect labels & tokenize instructions
  for (let idx = 0; idx < sourceLines.length; idx++) {
    const lineNumber = idx + 1;
    const cleaned = stripComment(sourceLines[idx]);
    if (!cleaned) continue;

    let remainder = cleaned;
    const labelMatch = remainder.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (labelMatch) {
      const labelName = labelMatch[1];
      if (labels[labelName] !== undefined) {
        diagnostics.push({
          lineNumber,
          message: `Duplicate label "${labelName}".`,
          severity: 'error',
        });
      } else {
        labels[labelName] = pending.length;
        currentLabelForNext = labelName;
      }
      remainder = labelMatch[2].trim();
      if (!remainder) continue;
    }

    const firstSpace = remainder.search(/\s/);
    const opcodeRaw = (firstSpace === -1 ? remainder : remainder.slice(0, firstSpace)).toUpperCase();
    const rest = firstSpace === -1 ? '' : remainder.slice(firstSpace + 1).trim();
    const operandTokens = rest ? splitOperands(rest) : [];

    const address = pending.length;
    lineToAddress[lineNumber] = address;
    pending.push({
      address,
      lineNumber,
      rawText: cleaned,
      opcodeRaw,
      operandTokens,
      labelHere: currentLabelForNext,
    });
    currentLabelForNext = undefined;
  }

  // Pass 2: validate opcodes, operands, and resolve labels
  const instructions: AssembledInstruction[] = [];

  for (const item of pending) {
    const canonical = (OPCODE_ALIASES[item.opcodeRaw] ?? item.opcodeRaw) as Opcode;
    if (!OPCODE_MAP[canonical]) {
      diagnostics.push({
        lineNumber: item.lineNumber,
        message: `Unknown instruction "${item.opcodeRaw}".`,
        severity: 'error',
      });
      continue;
    }

    const operands: Operand[] = [];
    let lineError = false;

    const fail = (msg: string) => {
      diagnostics.push({ lineNumber: item.lineNumber, message: msg, severity: 'error' });
      lineError = true;
    };

    const parseRegOrFail = (tok: string, role: string): Operand | null => {
      const reg = parseRegister(tok);
      if (reg === null) {
        fail(`Expected register (R0-R7) for ${role}, got "${tok}".`);
        return null;
      }
      return { kind: 'reg', reg };
    };

    const parseValOrFail = (tok: string, role: string): Operand | null => {
      const reg = parseRegister(tok);
      if (reg !== null) return { kind: 'reg', reg };
      const imm = parseInteger(tok);
      if (imm !== null) return { kind: 'imm', value: imm | 0 };
      fail(`Expected register or integer immediate for ${role}, got "${tok}".`);
      return null;
    };

    const parseMemOrFail = (tok: string): Operand | null => {
      const mem = parseMemoryOperand(tok);
      if (!mem) {
        fail(`Expected memory operand like [0] or [R0 + 2], got "${tok}".`);
        return null;
      }
      return mem;
    };

    const parseLabelOrFail = (tok: string): Operand | null => {
      if (labels[tok] === undefined) {
        fail(`Undefined label "${tok}".`);
        return null;
      }
      return { kind: 'label', name: tok, resolvedAddress: labels[tok] };
    };

    switch (canonical) {
      case 'NOP':
      case 'RET':
      case 'HALT': {
        if (item.operandTokens.length !== 0) {
          fail(`${canonical} takes no operands.`);
        }
        break;
      }
      case 'POP': {
        if (item.operandTokens.length !== 1) {
          fail(`POP expects 1 register operand.`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'destination');
        if (op0) operands.push(op0);
        break;
      }
      case 'PUSH':
      case 'OUT':
      case 'OUTC': {
        if (item.operandTokens.length !== 1) {
          fail(`${canonical} expects 1 register or immediate operand.`);
          break;
        }
        const op0 = parseValOrFail(item.operandTokens[0], 'value');
        if (op0) operands.push(op0);
        break;
      }
      case 'MOV': {
        if (item.operandTokens.length !== 2) {
          fail(`MOV expects 2 operands: MOV Rd, Rs|#imm.`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'destination');
        const op1 = parseValOrFail(item.operandTokens[1], 'source');
        if (op0 && op1) operands.push(op0, op1);
        break;
      }
      case 'LOAD': {
        if (item.operandTokens.length !== 2) {
          fail(`LOAD expects 2 operands: LOAD Rd, [addr|Rs+off].`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'destination');
        const op1 = parseMemOrFail(item.operandTokens[1]);
        if (op0 && op1) operands.push(op0, op1);
        break;
      }
      case 'STORE': {
        if (item.operandTokens.length !== 2) {
          fail(`STORE expects 2 operands: STORE Rs, [addr|Rd+off].`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'source');
        const op1 = parseMemOrFail(item.operandTokens[1]);
        if (op0 && op1) operands.push(op0, op1);
        break;
      }
      case 'CMP': {
        if (item.operandTokens.length !== 2) {
          fail(`CMP expects 2 operands: CMP Ra, Rb|#imm.`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'left operand');
        const op1 = parseValOrFail(item.operandTokens[1], 'right operand');
        if (op0 && op1) operands.push(op0, op1);
        break;
      }
      case 'ADD':
      case 'SUB':
      case 'MUL':
      case 'DIV':
      case 'MOD':
      case 'AND':
      case 'OR':
      case 'XOR':
      case 'SHL':
      case 'SHR': {
        if (item.operandTokens.length !== 3) {
          fail(`${canonical} expects 3 operands: ${canonical} Rd, Ra, Rb|#imm.`);
          break;
        }
        const op0 = parseRegOrFail(item.operandTokens[0], 'destination');
        const op1 = parseRegOrFail(item.operandTokens[1], 'first source');
        const op2 = parseValOrFail(item.operandTokens[2], 'second source');
        if (op0 && op1 && op2) operands.push(op0, op1, op2);
        break;
      }
      case 'JMP':
      case 'JZ':
      case 'JNZ':
      case 'JLT':
      case 'JGT':
      case 'JLE':
      case 'JGE':
      case 'CALL': {
        if (item.operandTokens.length !== 1) {
          fail(`${canonical} expects 1 label operand.`);
          break;
        }
        const op0 = parseLabelOrFail(item.operandTokens[0]);
        if (op0) operands.push(op0);
        break;
      }
    }

    if (!lineError) {
      const word = encodeBytecode(canonical, operands);
      instructions.push({
        address: item.address,
        lineNumber: item.lineNumber,
        rawText: item.rawText,
        opcode: canonical,
        operands,
        bytecodeWord: word,
        bytecodeHex: `0x${word.toString(16).toUpperCase().padStart(8, '0')}`,
        labelHere: item.labelHere,
      });
    }
  }

  return {
    success: diagnostics.filter((d) => d.severity === 'error').length === 0,
    instructions,
    labels,
    diagnostics,
    sourceLines,
    lineToAddress,
  };
}
