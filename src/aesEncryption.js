const SECRET_KEY = "AirGuard1234Key!";
const INIT_VECTOR = "AirGuardIV123456";

async function getKey() {
    const keyBytes = new TextEncoder().encode(SECRET_KEY);
    return await crypto.subtle.importKey(
        "raw", keyBytes, { name: "AES-CBC" }, false, ["encrypt"]
    );
}

function numberTo8Bytes(num) {
    const bytes = new Uint8Array(8);
    let val = num;
    for (let i = 7; i >= 0; i--) {
        bytes[i] = val & 0xff;
        val = Math.floor(val / 256);
    }
    return bytes;
}

export async function encryptPlaneWithTimestamp(planeObject) {
    const key = await getKey();
    const iv = new TextEncoder().encode(INIT_VECTOR);

    const timestampBytes = numberTo8Bytes(Math.floor(Date.now() / 1000));
    const jsonBytes = new TextEncoder().encode(JSON.stringify(planeObject));

    const combined = new Uint8Array(8 + jsonBytes.length);
    combined.set(timestampBytes, 0);
    combined.set(jsonBytes, 8);

    const encrypted = await crypto.subtle.encrypt({ name: "AES-CBC", iv }, key, combined);

    const bytes = new Uint8Array(encrypted);
    return btoa(String.fromCharCode(...bytes));
}