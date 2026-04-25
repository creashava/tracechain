/**
 * Generates a SHA-256 hash of a JavaScript object (form data).
 * This hash is used for data integrity verification on the blockchain.
 * 
 * @param {Object} formData - The form data to hash
 * @returns {Promise<string>} - The SHA-256 hash in hex format
 */
export async function generateDataHash(formData) {
    // Sort keys to ensure consistent hashing if the object structure is the same
    const sortedData = Object.keys(formData)
        .sort()
        .reduce((acc, key) => {
            acc[key] = formData[key]
            return acc
        }, {})

    const dataString = JSON.stringify(sortedData)
    const msgUint8 = new TextEncoder().encode(dataString)
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const hashHex = hashArray
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')

    return hashHex
}
