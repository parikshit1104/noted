export function verifySlackRequest(input: {body: string; timestamp: string | null; signature: string | null; secret: string | undefined; now?: number}): boolean;
