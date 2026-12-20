const {
    GOOGLE_SHEET_ID,
    GOOGLE_SERVICE_ACCOUNT_EMAIL,
    GOOGLE_PRIVATE_KEY,
    GOOGLE_SERVICE_ACCOUNT_JSON,
} = require('../config');

// Tab name + header row. Missing tabs are created on first connection.
const TABLES = {
    users: ['id', 'username', 'password'],
    characters: ['id', 'name', 'atk', 'intelligence', 'health', 'isMonster', 'img', 'idPlayer'],
};

// Sheets returns formatted cells as text, so rows are converted on the way out.
const readString = (value) => (value === undefined || value === null ? '' : String(value));

const readNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

const readBoolean = (value) =>
    value === true ||
    String(value ?? '')
        .trim()
        .toLowerCase() === 'true';

const toUser = (row) => ({
    id: readString(row.get('id')),
    username: readString(row.get('username')),
    password: readString(row.get('password')),
});

const toCharacter = (row) => ({
    id: readString(row.get('id')),
    name: readString(row.get('name')),
    atk: readNumber(row.get('atk')),
    intelligence: readNumber(row.get('intelligence')),
    health: readNumber(row.get('health')),
    isMonster: readBoolean(row.get('isMonster')),
    img: readString(row.get('img')),
    idPlayer: readString(row.get('idPlayer')),
});

// Lazy so tests can load this module without a Google connection.
let documentPromise = null;

const serviceAccountCredentials = () => {
    // .env carries either the two fields copied out of the service account key
    // file or the whole JSON on one line. The JSON wins when both are present.
    const keyFile = GOOGLE_SERVICE_ACCOUNT_JSON ? JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON) : null;
    const clientEmail = keyFile?.client_email || GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = keyFile?.private_key || GOOGLE_PRIVATE_KEY;

    if (!GOOGLE_SHEET_ID) {
        throw new Error(
            'GOOGLE_SHEET_ID is not set. It is the part of the spreadsheet URL between /d/ and /edit.',
        );
    }

    if (!clientEmail || !privateKey) {
        throw new Error(
            'Google service account credentials are missing. Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY (or GOOGLE_SERVICE_ACCOUNT_JSON) in .env.',
        );
    }

    return {
        clientEmail,
        // A .env file cannot carry real newlines, so the key file's \n escape
        // sequences have to be turned back into line breaks here.
        privateKey: privateKey.replace(/\\n/g, '\n'),
    };
};

// Only these two errors mean the tab is empty; anything else is a real failure.
const isBlankHeaderError = (error) =>
    /No values in the header row|All your header cells are blank/.test(error.message);

const ensureHeader = async (sheet, header) => {
    let actual;
    try {
        await sheet.loadHeaderRow();
        actual = sheet.headerValues;
    } catch (error) {
        if (!isBlankHeaderError(error)) throw error;
        await sheet.setHeaderRow(header);
        return;
    }

    // Columns are read by name, so wrong headers would silently return undefined.
    if (actual.join('|') !== header.join('|')) {
        throw new Error(
            `The "${sheet.title}" tab has the wrong columns. Expected: ${header.join(', ')}. Found: ${actual.filter(Boolean).join(', ')}.`,
        );
    }
};

const ensureTable = async (doc, title, header) => {
    const existing = doc.sheetsByTitle[title];

    if (!existing) return doc.addSheet({ title, headerValues: header });

    await ensureHeader(existing, header);
    return existing;
};

const openDocument = async () => {
    // Lazy require: google-spreadsheet pulls in ESM-only deps that Jest cannot load.
    const { GoogleSpreadsheet } = require('google-spreadsheet');
    const { JWT } = require('google-auth-library');

    const { clientEmail, privateKey } = serviceAccountCredentials();

    const auth = new JWT({
        email: clientEmail,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const doc = new GoogleSpreadsheet(GOOGLE_SHEET_ID, auth);
    await doc.loadInfo();

    for (const [title, header] of Object.entries(TABLES)) {
        await ensureTable(doc, title, header);
    }

    return doc;
};

const getDocument = () => {
    if (!documentPromise) {
        documentPromise = openDocument().catch((error) => {
            // Don't cache a failed connection; retry on the next request.
            documentPromise = null;
            throw error;
        });
    }

    return documentPromise;
};

const getTable = async (title) => {
    const doc = await getDocument();
    return doc.sheetsByTitle[title];
};

// Sheets has no transactions and every read pulls the whole tab, so two
// guards keep the datastore sane at this scale:
//
// 1) A short-lived row cache collapses bursts of reads (a PATCH does a
//    lookup plus an update = two full-tab scans otherwise). Any write
//    invalidates the affected table, so cached rows never outlive a change
//    made through this process. Another process could still write behind
//    our back — the TTL bounds that staleness window.
const ROW_CACHE_TTL_MS = 2000;
const rowCache = new Map();

const invalidateTable = (title) => rowCache.delete(title);

const readRows = async (title) => {
    const cached = rowCache.get(title);
    if (cached && cached.expiresAt > Date.now()) return cached.rows;

    const sheet = await getTable(title);
    // The row API has no query support, so read the tab and filter here.
    const rows = await sheet.getRows();

    // Sheets pads the range out to the last row it knows about, so blank rows
    // come back as row objects with no id. They are padding, not data.
    const dataRows = rows.filter((row) => row.get('id'));

    rowCache.set(title, { rows: dataRows, expiresAt: Date.now() + ROW_CACHE_TTL_MS });
    return dataRows;
};

// 2) A per-table promise queue serializes read-modify-write cycles, so two
//    concurrent updates can't interleave a stale read with a save. In-process
//    only — two API instances can still race, which is accepted at this scale.
const tableQueues = new Map();

const withTableLock = (title, fn) => {
    const previous = tableQueues.get(title) || Promise.resolve();
    const current = previous.then(() => fn());
    // Keep the chain alive even when fn rejects; callers still see the error.
    tableQueues.set(
        title,
        current.catch(() => {}),
    );
    return current;
};

async function findUserByUsername(username) {
    const rows = await readRows('users');
    const row = rows.find((candidate) => readString(candidate.get('username')) === username);

    return row ? toUser(row) : null;
}

async function createUser(user) {
    const sheet = await getTable('users');
    const row = await sheet.addRow(user);
    invalidateTable('users');

    return toUser(row);
}

async function findCharacter(id) {
    const rows = await readRows('characters');
    const row = rows.find((candidate) => readString(candidate.get('id')) === id);

    return row ? toCharacter(row) : null;
}

async function findCharactersByPlayer(idPlayer) {
    const rows = await readRows('characters');
    const owned = rows
        .filter((row) => readString(row.get('idPlayer')) === idPlayer)
        .map(toCharacter);

    return owned.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

async function getRandomCharacter() {
    const rows = await readRows('characters');
    if (rows.length === 0) return null;

    return toCharacter(rows[Math.floor(Math.random() * rows.length)]);
}

async function createCharacter(character) {
    const sheet = await getTable('characters');
    const row = await sheet.addRow(character);
    invalidateTable('characters');

    return toCharacter(row);
}

// A missing row here is a bug upstream, not a lookup miss.
async function updateCharacter(id, fields) {
    return withTableLock('characters', async () => {
        const rows = await readRows('characters');
        const row = rows.find((candidate) => readString(candidate.get('id')) === id);

        if (!row) throw new Error(`updateCharacter: no character with id "${id}"`);

        row.assign(fields);
        await row.save();
        invalidateTable('characters');

        return toCharacter(row);
    });
}

async function deleteCharacter(id) {
    return withTableLock('characters', async () => {
        const rows = await readRows('characters');
        const row = rows.find((candidate) => readString(candidate.get('id')) === id);

        if (!row) return;

        await row.delete();
        invalidateTable('characters');
    });
}

module.exports = {
    findUserByUsername,
    createUser,
    findCharacter,
    findCharactersByPlayer,
    getRandomCharacter,
    createCharacter,
    updateCharacter,
    deleteCharacter,
};
