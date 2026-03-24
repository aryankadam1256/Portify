import type { VideoResult } from "./types";

/**
 * Calculates Levenshtein distance between two strings
 * Time Complexity: O(n*m)
 */
export function levenshteinDistance(s1: string, s2: string): number {
  const len1 = s1.length;
  const len2 = s2.length;
  const matrix: number[][] = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1, // Deletion
        matrix[i][j - 1] + 1, // Insertion
        matrix[i - 1][j - 1] + cost // Substitution
      );
    }
  }

  return matrix[len1][len2];
}

/**
 * Returns a normalized similarity score between 0 and 1.
 * 1 meaning identical, 0 meaning completely different.
 */
export function normalizedSimilarity(s1: string, s2: string): number {
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1.0;
  
  const distance = levenshteinDistance(s1.toLowerCase(), s2.toLowerCase());
  return 1 - distance / maxLen;
}

/**
 * The core Matching Engine function that scores all candidate YouTube videos
 * and returns the best one.
 * 
 * Uses string similarity combined with a heuristic weighting system.
 */
export function findBestMatch(
  queryTitle: string,
  queryArtist: string,
  candidates: any[]
): VideoResult | null {
  if (!candidates || candidates.length === 0) return null;

  const targetQuery = `${queryArtist} - ${queryTitle}`.toLowerCase();
  
  let bestScore = -1;
  let bestCandidate: VideoResult | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    if (!item.snippet || !item.id?.videoId) continue;

    const ytTitle = item.snippet.title.toLowerCase();
    const ytChannel = item.snippet.channelTitle.toLowerCase();
    
    // 1. Calculate base text similarity
    let score = normalizedSimilarity(targetQuery, ytTitle);

    // 2. Trust YouTube's search ranking engine massively! 
    // Top 1 gets +0.4, Top 2 gets +0.25, Top 3 gets +0.15
    if (i === 0) score += 0.4;
    else if (i === 1) score += 0.25;
    else if (i === 2) score += 0.15;

    // 3. Apply heuristics based on channel name
    const artistLower = queryArtist.toLowerCase();
    
    // Massive boost if the channel name matches the artist name directly!
    // E.g. "Maroon 5" -> "Maroon 5", "Maroon5VEVO"
    if (ytChannel.includes(artistLower) || artistLower.includes(ytChannel.replace('vevo', '').trim())) {
      score += 0.5;
    }

    if (ytChannel.includes('official') || ytChannel.includes('vevo')) {
      score += 0.15;
    }
    if (ytChannel.includes('topic') || ytChannel.includes('music')) {
      score += 0.10;
    }
    
    // Additional heuristics: penalties for cover/live if not requested
    const isLiveTarget = targetQuery.includes('live');
    const isCoverTarget = targetQuery.includes('cover');
    
    if (!isCoverTarget && ytTitle.includes('cover')) {
      score -= 0.3;
    }
    if (!isLiveTarget && ytTitle.includes('live') && !ytChannel.includes('vevo')) {
      score -= 0.2;
    }
    if (ytTitle.includes('karaoke')) {
      score -= 0.3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = {
        videoId: item.id.videoId,
        title: item.snippet.title, // Keep original casing for UI
        channelName: item.snippet.channelTitle
      };
    }
  }

  // Set a minimum threshold so we don't return completely unrelated junk
  if (bestScore < 0.4) {
    return null;
  }

  return bestCandidate;
}
