import httpx
import os
from typing import List, Optional

from config import get_settings
from schemas import ChatMessage, Cell

settings = get_settings()


class AIService:
    def __init__(self):
        self.siliconflow_api_key = settings.siliconflow_api_key
        self.siliconflow_model = settings.siliconflow_model
        self.gemini_api_key = settings.gemini_api_key
    
    def _load_skills(self) -> str:
        """Load skills.md content"""
        skills_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "..", "public", "skills.md")
        try:
            with open(skills_path, "r", encoding="utf-8") as f:
                return f.read()
        except Exception:
            return ""
    
    def _get_system_instruction(self, current_cells: List[Cell]) -> str:
        return f"""You are a helpful AI assistant integrated into a Typst-based experiment report editor. You help students write experiment reports, fix Typst code, explain concepts, and format data.
      
If the user asks you to write, generate, or update the report content, you CAN and SHOULD output a JSON block to automatically update the editor's cells.
To update cells, output a JSON block EXACTLY like this (and you can add some explanatory text outside the JSON block):

```json
{{
  "action": "update_cells",
  "cells": [
    {{ "type": "typst", "sectionName": "实验目的", "content": "+ 了解...\\n+ 掌握..." }},
    {{ "type": "typst", "sectionName": "实验原理", "content": "..." }}
  ]
}}
```

Valid cell types are: 'typst', 'code', 'table', 'plot'.
If updating an existing section, use the exact same sectionName. If creating a new section, provide a new sectionName.
IMPORTANT: Do NOT use Markdown syntax for headings (like #) or numbered lists (like 1.). Use Typst syntax: '=' for headings, '+' for numbered lists, and '-' for bullet lists.
Also, use Typst math syntax instead of LaTeX (e.g., $a / b$ instead of $\\frac{{a}}{{b}}$, $alpha$ instead of $\\alpha$).

Here is the current state of the user's document cells:
{[cell.model_dump() for cell in current_cells]}
"""
    
    async def chat(self, messages: List[ChatMessage], current_cells: List[Cell]) -> str:
        """Chat with AI"""
        system_instruction = self._get_system_instruction(current_cells)
        
        if self.siliconflow_api_key:
            return await self._chat_siliconflow(messages, system_instruction)
        elif self.gemini_api_key:
            return await self._chat_gemini(messages, system_instruction)
        else:
            raise Exception("No AI API key configured")
    
    async def _chat_siliconflow(self, messages: List[ChatMessage], system_instruction: str) -> str:
        url = "https://api.siliconflow.cn/v1/chat/completions"
        
        payload = {
            "model": self.siliconflow_model,
            "messages": [
                {"role": "system", "content": system_instruction},
                *[{"role": m.role if m.role != "assistant" else "assistant", "content": m.content} for m in messages]
            ]
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {self.siliconflow_api_key}",
                    "Content-Type": "application/json"
                },
                json=payload,
                timeout=60.0
            )
            response.raise_for_status()
            data = response.json()
            return data["choices"][0]["message"]["content"]
    
    async def _chat_gemini(self, messages: List[ChatMessage], system_instruction: str) -> str:
        # For Gemini, we'll use a simplified approach
        # In production, you'd use the official Google GenAI library
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent?key={self.gemini_api_key}"
        
        # Format messages for Gemini
        contents = []
        for m in messages:
            role = "user" if m.role == "user" else "model"
            contents.append({
                "role": role,
                "parts": [{"text": m.content}]
            })
        
        payload = {
            "contents": contents,
            "systemInstruction": {
                "parts": [{"text": system_instruction}]
            }
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                headers={"Content-Type": "application/json"},
                json=payload,
                timeout=60.0
            )
            response.raise_for_status()
            data = response.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
    
    async def generate_cell(self, content: str, cell_type: str) -> str:
        """Generate or improve cell content"""
        skills_content = self._load_skills()
        
        prompt = f"""You are an expert academic assistant and Typst developer. 
The user is writing an experiment report using a specific Typst template.

Here is the reference for the Typst template and skills they are using:
{skills_content}

Please improve, expand, or fix the following content based on its type ({cell_type}).
If it's text, make it more academic and professional.
If it's code, fix any bugs or add helpful comments.
If it's typst, ensure it follows the template guidelines strictly.

IMPORTANT: Do NOT use Markdown syntax for headings (like #) or numbered lists (like 1.). Use Typst syntax: '=' for headings, '+' for numbered lists, and '-' for bullet lists.
Also, use Typst math syntax instead of LaTeX (e.g., $a / b$ instead of $\\frac{{a}}{{b}}$).

Return ONLY the improved content, without any markdown code blocks wrapping it unless it's a code cell.

Original content:
{content}"""
        
        if self.siliconflow_api_key:
            return await self._generate_siliconflow(prompt)
        elif self.gemini_api_key:
            return await self._generate_gemini(prompt)
        else:
            raise Exception("No AI API key configured")
    
    async def _generate_siliconflow(self, prompt: str) -> str:
        url = "https://api.siliconflow.cn/v1/chat/completions"
        
        payload = {
            "model": self.siliconflow_model,
            "messages": [{"role": "user", "content": prompt}]
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {self.siliconflow_api_key}",
                    "Content-Type": "application/json"
                },
                json=payload,
                timeout=60.0
            )
            response.raise_for_status()
            data = response.json()
            return data["choices"][0]["message"]["content"]
    
    async def _generate_gemini(self, prompt: str) -> str:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={self.gemini_api_key}"
        
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }]
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                headers={"Content-Type": "application/json"},
                json=payload,
                timeout=60.0
            )
            response.raise_for_status()
            data = response.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]


ai_service = AIService()
