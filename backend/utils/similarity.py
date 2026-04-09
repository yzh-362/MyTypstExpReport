import hashlib
from difflib import SequenceMatcher
from typing import List, Tuple


def calculate_hash(content: str) -> str:
    """Calculate SHA-256 hash of content"""
    return hashlib.sha256(content.encode('utf-8')).hexdigest()


def calculate_similarity(text1: str, text2: str) -> float:
    """
    Calculate similarity ratio between two texts using SequenceMatcher.
    Returns a float between 0 and 1.
    """
    if not text1 or not text2:
        return 0.0
    
    # Normalize texts (remove extra whitespace)
    text1 = ' '.join(text1.split())
    text2 = ' '.join(text2.split())
    
    matcher = SequenceMatcher(None, text1, text2)
    return matcher.ratio()


def find_most_similar(content: str, existing_contents: List[str]) -> Tuple[str, float]:
    """
    Find the most similar content from a list.
    Returns tuple of (most_similar_content, similarity_ratio).
    """
    if not existing_contents:
        return "", 0.0
    
    max_similarity = 0.0
    most_similar = ""
    
    for existing in existing_contents:
        similarity = calculate_similarity(content, existing)
        if similarity > max_similarity:
            max_similarity = similarity
            most_similar = existing
    
    return most_similar, max_similarity


def is_duplicate(content: str, existing_templates: List[Tuple[str, str]], threshold: float = 0.95) -> Tuple[bool, float, str]:
    """
    Check if content is a duplicate based on similarity threshold.
    
    Args:
        content: New content to check
        existing_templates: List of tuples (hash, source_code) of existing templates
        threshold: Similarity threshold (default 0.95 = 95%)
    
    Returns:
        Tuple of (is_duplicate, similarity_score, matched_hash)
    """
    # First check exact hash match
    content_hash = calculate_hash(content)
    for existing_hash, existing_code in existing_templates:
        if existing_hash == content_hash:
            return True, 1.0, existing_hash
    
    # Then check similarity
    existing_codes = [code for _, code in existing_templates]
    most_similar, similarity = find_most_similar(content, existing_codes)
    
    if similarity >= threshold:
        # Find the hash of the most similar content
        for existing_hash, existing_code in existing_templates:
            if existing_code == most_similar:
                return True, similarity, existing_hash
    
    return False, similarity, ""
