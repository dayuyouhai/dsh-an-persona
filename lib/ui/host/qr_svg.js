const EXP = new Array(512);
const LOG = new Array(256);
let seed = 1;
for (let i = 0; i < 255; i++) {
    EXP[i] = seed;
    LOG[seed] = i;
    seed <<= 1;
    if ((seed & 0x100) !== 0)
        seed ^= 0x11d;
}
for (let i = 255; i < 512; i++)
    EXP[i] = EXP[i - 255];
function mul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}
function ecPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        for (let j = 0; j < poly.length; j++) {
            next[j] = next[j] ^ poly[j];
            next[j + 1] = next[j + 1] ^ mul(poly[j], EXP[i]);
        }
        poly = next;
    }
    return poly;
}
function ecBytes(data, degree) {
    const gen = ecPoly(degree);
    const out = new Array(data.length + degree).fill(0);
    for (let i = 0; i < data.length; i++)
        out[i] = data[i];
    for (let i = 0; i < data.length; i++) {
        const factor = out[i];
        if (factor === 0)
            continue;
        for (let j = 0; j < gen.length; j++)
            out[i + j] = out[i + j] ^ mul(gen[j], factor);
    }
    return out.slice(data.length);
}
const EC_PER_BLOCK = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18];
const BLOCKS = [
    [[1, 19]], [[1, 34]], [[1, 55]], [[1, 80]], [[1, 108]],
    [[2, 68]], [[2, 78]], [[2, 97]], [[2, 116]], [[2, 68], [2, 69]],
];
const CAPACITY = [17, 32, 53, 78, 106, 134, 154, 192, 230, 271];
function payloadCodewords(text, version) {
    const bytes = Buffer.from(text, 'utf8');
    const bits = [];
    const put = (value, width) => {
        for (let i = width - 1; i >= 0; i--)
            bits.push((value >>> i) & 1);
    };
    put(4, 4);
    put(bytes.length, version <= 9 ? 8 : 16);
    for (const byte of bytes)
        put(byte, 8);
    const total = BLOCKS[version - 1].reduce((sum, [count, len]) => sum + count * len, 0) * 8;
    for (let i = 0; i < 4 && bits.length < total; i++)
        bits.push(0);
    while (bits.length % 8 !== 0)
        bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
        let byte = 0;
        for (let j = 0; j < 8; j++)
            byte = (byte << 1) | (bits[i + j] ?? 0);
        data.push(byte);
    }
    let pad = 0xec;
    while (data.length < total / 8) {
        data.push(pad);
        pad = pad === 0xec ? 0x11 : 0xec;
    }
    return data;
}
function codewords(text, version) {
    const data = payloadCodewords(text, version);
    const blocks = [];
    let offset = 0;
    for (const [count, len] of BLOCKS[version - 1]) {
        for (let i = 0; i < count; i++) {
            const chunk = data.slice(offset, offset + len);
            offset += len;
            blocks.push({ data: chunk, ec: ecBytes(chunk, EC_PER_BLOCK[version - 1]) });
        }
    }
    const out = [];
    const maxData = Math.max(...blocks.map((block) => block.data.length));
    for (let i = 0; i < maxData; i++) {
        for (const block of blocks)
            if (i < block.data.length)
                out.push(block.data[i]);
    }
    const maxEc = Math.max(...blocks.map((block) => block.ec.length));
    for (let i = 0; i < maxEc; i++) {
        for (const block of blocks)
            if (i < block.ec.length)
                out.push(block.ec[i]);
    }
    return out;
}
function alignmentPositions(version) {
    if (version === 1)
        return [];
    const count = Math.floor(version / 7) + 2;
    const size = version * 4 + 17;
    const step = Math.ceil((size - 13) / (count - 1) / 2) * 2;
    const positions = [6];
    for (let i = 1; i < count; i++)
        positions.push(size - 7 - (count - 1 - i) * step);
    return positions;
}
export function qrMatrix(text) {
    const bytes = Buffer.byteLength(text, 'utf8');
    const version = CAPACITY.findIndex((cap) => bytes <= cap) + 1;
    if (version < 1)
        throw new Error('qr-too-long');
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (row, col, value, reserve = true) => {
        modules[row][col] = value;
        if (reserve)
            fixed[row][col] = true;
    };
    const finder = (row, col) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = row + dr;
                const c = col + dc;
                if (r < 0 || r >= size || c < 0 || c >= size)
                    continue;
                const on = (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6))
                    || (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6))
                    || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
                set(r, c, on);
            }
        }
    };
    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) {
        set(6, i, i % 2 === 0);
        set(i, 6, i % 2 === 0);
    }
    for (const row of alignmentPositions(version)) {
        for (const col of alignmentPositions(version)) {
            if ((row === 6 && col === 6) || (row === 6 && col === size - 7) || (row === size - 7 && col === 6))
                continue;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    set(row + dr, col + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
                }
            }
        }
    }
    for (let i = 0; i <= 5; i++)
        set(i, 8, false);
    set(7, 8, false);
    set(8, 8, false);
    set(8, 7, false);
    for (let i = 8; i < 15; i++)
        set(size - 15 + i, 8, false);
    for (let i = 0; i < 8; i++)
        set(8, size - 1 - i, false);
    for (let i = 9; i < 15; i++)
        set(8, 14 - i, false);
    set(size - 8, 8, true);
    if (version >= 7) {
        for (let i = 0; i < 18; i++) {
            const a = size - 11 + (i % 3);
            const b = Math.floor(i / 3);
            set(a, b, false);
            set(b, a, false);
        }
    }
    const bits = [];
    for (const byte of codewords(text, version)) {
        for (let i = 7; i >= 0; i--)
            bits.push((byte >>> i) & 1);
    }
    let index = 0;
    let direction = -1;
    let row = size - 1;
    for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6)
            col--;
        for (;;) {
            for (let offset = 0; offset < 2; offset++) {
                const c = col - offset;
                if (!fixed[row][c]) {
                    modules[row][c] = (bits[index] ?? 0) === 1;
                    index += 1;
                }
            }
            row += direction;
            if (row < 0 || row >= size) {
                row -= direction;
                direction = -direction;
                break;
            }
        }
    }
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (!fixed[r][c] && (r + c) % 2 === 0)
                modules[r][c] = !modules[r][c];
        }
    }
    const formatData = (1 << 3) | 0;
    let rem = formatData << 10;
    const bitLength = (value) => {
        let len = 0;
        let n = value;
        while (n > 0) {
            len += 1;
            n >>>= 1;
        }
        return len;
    };
    while (bitLength(rem) - 11 >= 0)
        rem ^= 0x537 << (bitLength(rem) - 11);
    const format = ((formatData << 10) | rem) ^ 0x5412;
    const bit = (value, at) => ((value >>> at) & 1) === 1;
    for (let i = 0; i < 15; i++) {
        const value = bit(format, i);
        if (i < 6)
            set(i, 8, value);
        else if (i < 8)
            set(i + 1, 8, value);
        else
            set(size - 15 + i, 8, value);
        if (i < 8)
            set(8, size - 1 - i, value);
        else if (i < 9)
            set(8, 7, value);
        else
            set(8, 14 - i, value);
    }
    if (version >= 7) {
        let vrem = version;
        for (let i = 0; i < 12; i++)
            vrem = (vrem << 1) ^ ((vrem >>> 11) * 0x1f25);
        const value = (version << 12) | vrem;
        for (let i = 0; i < 18; i++) {
            const a = size - 11 + (i % 3);
            const b = Math.floor(i / 3);
            set(a, b, bit(value, i));
            set(b, a, bit(value, i));
        }
    }
    return { size, modules };
}
export function qrSvg(text, label = '扫码登录二维码') {
    const { size, modules } = qrMatrix(text);
    const quiet = 4;
    const total = size + quiet * 2;
    let path = '';
    for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
            if (modules[row][col])
                path += `M${col + quiet} ${row + quiet}h1v1h-1z`;
        }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${total * 4}" height="${total * 4}" role="img" aria-label="${label}">`
        + `<rect width="${total}" height="${total}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
