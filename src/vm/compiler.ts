// Mini-Lang to TinyIR Intermediate Code Compiler
// Supports: let, assignment, if/else, while, fn(params), return, print,
// arithmetic (+ - * / %), comparisons (== != < <= > >=), unary minus, recursion.

type TokenType =
  | 'LET'
  | 'FN'
  | 'IF'
  | 'ELSE'
  | 'WHILE'
  | 'RETURN'
  | 'PRINT'
  | 'IDENT'
  | 'NUMBER'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACE'
  | 'RBRACE'
  | 'COMMA'
  | 'SEMI'
  | 'ASSIGN'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;

  while (i < source.length) {
    const ch = source[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < source.length && /[0-9]/.test(source[i])) {
        num += source[i++];
      }
      tokens.push({ type: 'NUMBER', value: num, line });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        ident += source[i++];
      }
      const kwMap: Record<string, TokenType> = {
        let: 'LET',
        fn: 'FN',
        if: 'IF',
        else: 'ELSE',
        while: 'WHILE',
        return: 'RETURN',
        print: 'PRINT',
      };
      tokens.push({ type: kwMap[ident] ?? 'IDENT', value: ident, line });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (['==', '!=', '<=', '>='].includes(two)) {
      tokens.push({ type: 'OP', value: two, line });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '%', '<', '>'].includes(ch)) {
      tokens.push({ type: 'OP', value: ch, line });
      i++;
      continue;
    }
    if (ch === '=') {
      tokens.push({ type: 'ASSIGN', value: '=', line });
      i++;
      continue;
    }
    if (ch === '(') { tokens.push({ type: 'LPAREN', value: '(', line }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN', value: ')', line }); i++; continue; }
    if (ch === '{') { tokens.push({ type: 'LBRACE', value: '{', line }); i++; continue; }
    if (ch === '}') { tokens.push({ type: 'RBRACE', value: '}', line }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA', value: ',', line }); i++; continue; }
    if (ch === ';') { tokens.push({ type: 'SEMI', value: ';', line }); i++; continue; }

    throw new Error(`Line ${line}: Unexpected character "${ch}".`);
  }

  tokens.push({ type: 'EOF', value: '', line });
  return tokens;
}

type Expr =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string; line: number }
  | { kind: 'unary'; op: '-'; expr: Expr }
  | { kind: 'binary'; op: string; left: Expr; right: Expr }
  | { kind: 'call'; name: string; args: Expr[]; line: number };

type Stmt =
  | { kind: 'let'; name: string; expr: Expr; line: number }
  | { kind: 'assign'; name: string; expr: Expr; line: number }
  | { kind: 'print'; expr: Expr }
  | { kind: 'return'; expr: Expr | null }
  | { kind: 'if'; cond: Expr; thenBody: Stmt[]; elseBody: Stmt[] }
  | { kind: 'while'; cond: Expr; body: Stmt[] }
  | { kind: 'expr'; expr: Expr };

interface FnDecl {
  name: string;
  params: string[];
  body: Stmt[];
  line: number;
}

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private consume(type?: TokenType, msg?: string): Token {
    const tok = this.peek();
    if (type && tok.type !== type) {
      throw new Error(msg ?? `Line ${tok.line}: Expected ${type}, got "${tok.value || tok.type}".`);
    }
    this.pos++;
    return tok;
  }

  parseProgram(): { functions: FnDecl[]; mainBody: Stmt[] } {
    const functions: FnDecl[] = [];
    const mainBody: Stmt[] = [];

    while (this.peek().type !== 'EOF') {
      if (this.peek().type === 'FN') {
        functions.push(this.parseFn());
      } else {
        mainBody.push(this.parseStmt());
      }
    }
    return { functions, mainBody };
  }

  private parseFn(): FnDecl {
    const fnTok = this.consume('FN');
    const nameTok = this.consume('IDENT', `Line ${fnTok.line}: Expected function name.`);
    this.consume('LPAREN');
    const params: string[] = [];
    if (this.peek().type !== 'RPAREN') {
      params.push(this.consume('IDENT', `Expected parameter name.`).value);
      while (this.peek().type === 'COMMA') {
        this.consume('COMMA');
        params.push(this.consume('IDENT', `Expected parameter name.`).value);
      }
    }
    this.consume('RPAREN');
    const body = this.parseBlock();
    return { name: nameTok.value, params, body, line: fnTok.line };
  }

  private parseBlock(): Stmt[] {
    this.consume('LBRACE');
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
      stmts.push(this.parseStmt());
    }
    this.consume('RBRACE', `Expected closing "}".`);
    return stmts;
  }

  private parseStmt(): Stmt {
    const tok = this.peek();
    if (tok.type === 'LET') {
      this.consume('LET');
      const id = this.consume('IDENT', `Line ${tok.line}: Expected variable name after let.`);
      this.consume('ASSIGN', `Line ${tok.line}: Expected "=" in let declaration.`);
      const expr = this.parseExpr();
      this.consume('SEMI', `Line ${tok.line}: Expected ";" after let statement.`);
      return { kind: 'let', name: id.value, expr, line: tok.line };
    }
    if (tok.type === 'PRINT') {
      this.consume('PRINT');
      this.consume('LPAREN');
      const expr = this.parseExpr();
      this.consume('RPAREN');
      this.consume('SEMI', `Line ${tok.line}: Expected ";" after print(...).`);
      return { kind: 'print', expr };
    }
    if (tok.type === 'RETURN') {
      this.consume('RETURN');
      let expr: Expr | null = null;
      if (this.peek().type !== 'SEMI') {
        expr = this.parseExpr();
      }
      this.consume('SEMI', `Line ${tok.line}: Expected ";" after return.`);
      return { kind: 'return', expr };
    }
    if (tok.type === 'IF') {
      this.consume('IF');
      this.consume('LPAREN');
      const cond = this.parseExpr();
      this.consume('RPAREN');
      const thenBody = this.parseBlock();
      let elseBody: Stmt[] = [];
      if (this.peek().type === 'ELSE') {
        this.consume('ELSE');
        elseBody = this.parseBlock();
      }
      return { kind: 'if', cond, thenBody, elseBody };
    }
    if (tok.type === 'WHILE') {
      this.consume('WHILE');
      this.consume('LPAREN');
      const cond = this.parseExpr();
      this.consume('RPAREN');
      const body = this.parseBlock();
      return { kind: 'while', cond, body };
    }
    if (tok.type === 'IDENT' && this.tokens[this.pos + 1]?.type === 'ASSIGN') {
      const id = this.consume('IDENT');
      this.consume('ASSIGN');
      const expr = this.parseExpr();
      this.consume('SEMI', `Line ${tok.line}: Expected ";" after assignment.`);
      return { kind: 'assign', name: id.value, expr, line: tok.line };
    }

    const expr = this.parseExpr();
    this.consume('SEMI', `Line ${tok.line}: Expected ";" after expression.`);
    return { kind: 'expr', expr };
  }

  private parseExpr(): Expr {
    return this.parseEquality();
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (this.peek().type === 'OP' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.consume().value;
      const right = this.parseComparison();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseAdditive();
    while (
      this.peek().type === 'OP' &&
      ['<', '<=', '>', '>='].includes(this.peek().value)
    ) {
      const op = this.consume().value;
      const right = this.parseAdditive();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === 'OP' &&
      ['*', '/', '%'].includes(this.peek().value)
    ) {
      const op = this.consume().value;
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): Expr {
    if (this.peek().type === 'OP' && this.peek().value === '-') {
      this.consume();
      return { kind: 'unary', op: '-', expr: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expr {
    const tok = this.peek();
    if (tok.type === 'NUMBER') {
      this.consume();
      return { kind: 'num', value: parseInt(tok.value, 10) };
    }
    if (tok.type === 'IDENT') {
      this.consume();
      if (this.peek().type === 'LPAREN') {
        this.consume('LPAREN');
        const args: Expr[] = [];
        if (this.peek().type !== 'RPAREN') {
          args.push(this.parseExpr());
          while (this.peek().type === 'COMMA') {
            this.consume('COMMA');
            args.push(this.parseExpr());
          }
        }
        this.consume('RPAREN');
        return { kind: 'call', name: tok.value, args, line: tok.line };
      }
      return { kind: 'var', name: tok.value, line: tok.line };
    }
    if (tok.type === 'LPAREN') {
      this.consume('LPAREN');
      const expr = this.parseExpr();
      this.consume('RPAREN');
      return expr;
    }
    throw new Error(`Line ${tok.line}: Unexpected token "${tok.value || tok.type}".`);
  }
}

export interface CompileResult {
  success: boolean;
  irCode: string;
  error?: string;
  stats: {
    functions: number;
    irLines: number;
  };
}

export function compileMiniLangToIR(source: string): CompileResult {
  try {
    const tokens = tokenize(source);
    const parser = new Parser(tokens);
    const { functions, mainBody } = parser.parseProgram();

    const fnMap = new Map<string, FnDecl>();
    for (const fn of functions) {
      if (fnMap.has(fn.name)) {
        throw new Error(`Line ${fn.line}: Duplicate function "${fn.name}".`);
      }
      fnMap.set(fn.name, fn);
    }

    const lines: string[] = [
      '; Compiled by TinyVM Mini-Lang Compiler',
      '; R7 serves as local frame pointer in MEM[0..63]',
      '  MOV R7, #0',
      '  JMP __main',
      '',
    ];

    let labelCounter = 0;
    const nextLabel = (prefix: string) => `__${prefix}_${labelCounter++}`;

    const collectLocals = (stmts: Stmt[], initial: string[]): Map<string, number> => {
      const locals = new Map<string, number>();
      initial.forEach((p, idx) => locals.set(p, idx));
      const walk = (list: Stmt[]) => {
        for (const s of list) {
          if (s.kind === 'let' && !locals.has(s.name)) {
            locals.set(s.name, locals.size);
          } else if (s.kind === 'if') {
            walk(s.thenBody);
            walk(s.elseBody);
          } else if (s.kind === 'while') {
            walk(s.body);
          }
        }
      };
      walk(stmts);
      return locals;
    };

    const emitExpr = (expr: Expr, locals: Map<string, number>, frameSize: number) => {
      switch (expr.kind) {
        case 'num':
          lines.push(`  PUSH #${expr.value}`);
          return;
        case 'var': {
          const slot = locals.get(expr.name);
          if (slot === undefined) {
            throw new Error(`Line ${expr.line}: Undefined variable "${expr.name}".`);
          }
          lines.push(`  LOAD R0, [R7 + ${slot}]`);
          lines.push(`  PUSH R0`);
          return;
        }
        case 'unary': {
          emitExpr(expr.expr, locals, frameSize);
          lines.push(`  POP R1`);
          lines.push(`  MOV R2, #0`);
          lines.push(`  SUB R0, R2, R1`);
          lines.push(`  PUSH R0`);
          return;
        }
        case 'binary': {
          emitExpr(expr.left, locals, frameSize);
          emitExpr(expr.right, locals, frameSize);
          lines.push(`  POP R2`);
          lines.push(`  POP R1`);
          if (expr.op === '+') lines.push(`  ADD R0, R1, R2`);
          else if (expr.op === '-') lines.push(`  SUB R0, R1, R2`);
          else if (expr.op === '*') lines.push(`  MUL R0, R1, R2`);
          else if (expr.op === '/') lines.push(`  DIV R0, R1, R2`);
          else if (expr.op === '%') lines.push(`  MOD R0, R1, R2`);
          else {
            const trueLbl = nextLabel('cmp_true');
            const endLbl = nextLabel('cmp_end');
            lines.push(`  CMP R1, R2`);
            const jumpOp: Record<string, string> = {
              '==': 'JZ',
              '!=': 'JNZ',
              '<': 'JLT',
              '<=': 'JLE',
              '>': 'JGT',
              '>=': 'JGE',
            };
            lines.push(`  ${jumpOp[expr.op]} ${trueLbl}`);
            lines.push(`  MOV R0, #0`);
            lines.push(`  JMP ${endLbl}`);
            lines.push(`${trueLbl}:`);
            lines.push(`  MOV R0, #1`);
            lines.push(`${endLbl}:`);
          }
          lines.push(`  PUSH R0`);
          return;
        }
        case 'call': {
          const target = fnMap.get(expr.name);
          if (!target) {
            throw new Error(`Line ${expr.line}: Undefined function "${expr.name}".`);
          }
          if (expr.args.length !== target.params.length) {
            throw new Error(
              `Line ${expr.line}: Function "${expr.name}" expects ${target.params.length} args, got ${expr.args.length}.`
            );
          }
          for (const arg of expr.args) {
            emitExpr(arg, locals, frameSize);
          }
          lines.push(`  ADD R7, R7, #${frameSize}`);
          for (let i = expr.args.length - 1; i >= 0; i--) {
            lines.push(`  POP R0`);
            lines.push(`  STORE R0, [R7 + ${i}]`);
          }
          lines.push(`  CALL fn_${expr.name}`);
          lines.push(`  SUB R7, R7, #${frameSize}`);
          lines.push(`  PUSH R0`);
          return;
        }
      }
    };

    const emitStmts = (stmts: Stmt[], locals: Map<string, number>, frameSize: number, inFunction: boolean) => {
      for (const s of stmts) {
        switch (s.kind) {
          case 'let':
          case 'assign': {
            const slot = locals.get(s.name);
            if (slot === undefined) {
              throw new Error(`Line ${s.line}: Undefined variable "${s.name}".`);
            }
            emitExpr(s.expr, locals, frameSize);
            lines.push(`  POP R0`);
            lines.push(`  STORE R0, [R7 + ${slot}]`);
            break;
          }
          case 'print': {
            emitExpr(s.expr, locals, frameSize);
            lines.push(`  POP R0`);
            lines.push(`  OUT R0`);
            break;
          }
          case 'return': {
            if (!inFunction) {
              throw new Error(`Top-level return is not allowed.`);
            }
            if (s.expr) {
              emitExpr(s.expr, locals, frameSize);
              lines.push(`  POP R0`);
            } else {
              lines.push(`  MOV R0, #0`);
            }
            lines.push(`  RET`);
            break;
          }
          case 'if': {
            const elseLbl = nextLabel('else');
            const endLbl = nextLabel('endif');
            emitExpr(s.cond, locals, frameSize);
            lines.push(`  POP R0`);
            lines.push(`  CMP R0, #0`);
            lines.push(`  JZ ${elseLbl}`);
            emitStmts(s.thenBody, locals, frameSize, inFunction);
            lines.push(`  JMP ${endLbl}`);
            lines.push(`${elseLbl}:`);
            emitStmts(s.elseBody, locals, frameSize, inFunction);
            lines.push(`${endLbl}:`);
            break;
          }
          case 'while': {
            const loopLbl = nextLabel('while');
            const endLbl = nextLabel('endwhile');
            lines.push(`${loopLbl}:`);
            emitExpr(s.cond, locals, frameSize);
            lines.push(`  POP R0`);
            lines.push(`  CMP R0, #0`);
            lines.push(`  JZ ${endLbl}`);
            emitStmts(s.body, locals, frameSize, inFunction);
            lines.push(`  JMP ${loopLbl}`);
            lines.push(`${endLbl}:`);
            break;
          }
          case 'expr': {
            emitExpr(s.expr, locals, frameSize);
            lines.push(`  POP R0`);
            break;
          }
        }
      }
    };

    for (const fn of functions) {
      const locals = collectLocals(fn.body, fn.params);
      const frameSize = Math.max(1, locals.size);
      lines.push(`; Function ${fn.name}(${fn.params.join(', ')})`);
      lines.push(`fn_${fn.name}:`);
      emitStmts(fn.body, locals, frameSize, true);
      lines.push(`  MOV R0, #0`);
      lines.push(`  RET`);
      lines.push('');
    }

    const mainLocals = collectLocals(mainBody, []);
    const mainFrameSize = Math.max(1, mainLocals.size);
    lines.push('; Main entry point');
    lines.push('__main:');
    emitStmts(mainBody, mainLocals, mainFrameSize, false);
    lines.push('  HALT');

    return {
      success: true,
      irCode: lines.join('\n'),
      stats: {
        functions: functions.length,
        irLines: lines.filter((l) => l.trim() && !l.trim().startsWith(';')).length,
      },
    };
  } catch (err) {
    return {
      success: false,
      irCode: '',
      error: err instanceof Error ? err.message : 'Compilation failed.',
      stats: { functions: 0, irLines: 0 },
    };
  }
}
