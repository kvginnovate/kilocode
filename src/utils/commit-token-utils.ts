// kilocode_change - new file
import { countTokens } from "./countTokens"
import { buildApiHandler } from "../api"
import { ContextProxy } from "../core/config/ContextProxy"

export interface ChunkingOptions {
	maxChunks?: number
	warnThreshold?: number
}

export interface ChunkResult {
	chunks: string[]
	wasChunked: boolean
	exceedsLimit?: boolean
	chunkCount: number
}

export const CHUNKING_LIMITS = {
	MAX_CHUNKS: 20,
	WARN_THRESHOLD: 10,
	CHUNK_RATIO: 0.4,
} as const

/**
 * Estimates token count for text content
 */
export async function estimateTokenCount(text: string): Promise<number> {
	if (!text || text.trim().length === 0) {
		return 0
	}

	const contentBlocks = [{ type: "text" as const, text }]
	return await countTokens(contentBlocks, { useWorker: false })
}

/**
 * Gets the current model's context window size
 */
export function getContextWindow(): number {
	try {
		const contextProxy = ContextProxy.instance
		const apiConfiguration = contextProxy.getProviderSettings()
		const apiHandler = buildApiHandler(apiConfiguration)
		return apiHandler.getModel().info.contextWindow || 200000
	} catch (error) {
		return 200000
	}
}

/**
 * Checks if text exceeds the context window threshold
 */
export async function exceedsContextThreshold(text: string, threshold: number = 0.95): Promise<boolean> {
	const tokenCount = await estimateTokenCount(text)
	const contextWindow = getContextWindow()
	const maxTokensAllowed = Math.floor(contextWindow * threshold)

	return tokenCount > maxTokensAllowed
}

/**
 * Splits a git diff by files, respecting token limits
 */
export async function chunkDiffByFiles(
	diffText: string,
	targetChunkRatio: number = CHUNKING_LIMITS.CHUNK_RATIO,
	options: ChunkingOptions = {},
): Promise<ChunkResult> {
	const { maxChunks = CHUNKING_LIMITS.MAX_CHUNKS } = options
	const contextWindow = getContextWindow()
	const targetChunkSize = Math.floor(contextWindow * targetChunkRatio)

	const totalTokens = await estimateTokenCount(diffText)
	if (totalTokens <= targetChunkSize) {
		return { chunks: [diffText], wasChunked: false, chunkCount: 1, exceedsLimit: false }
	}

	const fileChunks: string[] = []
	const fileDiffs = diffText.split(/^diff --git /m).filter((chunk) => chunk.trim())

	if (fileDiffs.length <= 1) {
		return { chunks: [diffText], wasChunked: false, chunkCount: 1, exceedsLimit: false }
	}

	let currentChunk = ""
	let currentChunkTokens = 0

	for (const fileDiff of fileDiffs) {
		const fullFileDiff = fileDiff.startsWith("a/") ? `diff --git ${fileDiff}` : fileDiff
		const fileTokens = await estimateTokenCount(fullFileDiff)

		if (currentChunkTokens + fileTokens > targetChunkSize && currentChunk) {
			fileChunks.push(currentChunk.trim())
			currentChunk = fullFileDiff
			currentChunkTokens = fileTokens
		} else {
			currentChunk += (currentChunk ? "\n" : "") + fullFileDiff
			currentChunkTokens += fileTokens
		}
	}

	if (currentChunk.trim()) {
		fileChunks.push(currentChunk.trim())
	}

	// Calculate what the final chunk count would be
	const potentialChunkCount = fileChunks.length > 1 ? fileChunks.length : 1

	// Check if we exceed the maximum allowed chunks
	if (potentialChunkCount > maxChunks) {
		return {
			chunks: [diffText], // Fall back to single chunk
			wasChunked: false,
			exceedsLimit: true,
			chunkCount: potentialChunkCount,
		}
	}

	const finalChunks = fileChunks.length > 1 ? fileChunks : [diffText]

	return {
		chunks: finalChunks,
		wasChunked: fileChunks.length > 1,
		chunkCount: potentialChunkCount,
		exceedsLimit: false,
	}
}
