import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import util from "util";
import os from "os";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const execPromise = util.promisify(exec);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const { messages, currentCells } = req.body;
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Invalid messages format" });
      }

      const systemInstruction = `You are a helpful AI assistant integrated into a Typst-based experiment report editor. You help students write experiment reports, fix Typst code, explain concepts, and format data.
      
If the user asks you to write, generate, or update the report content, you CAN and SHOULD output a JSON block to automatically update the editor's cells.
To update cells, output a JSON block EXACTLY like this (and you can add some explanatory text outside the JSON block):

\`\`\`json
{
  "action": "update_cells",
  "cells": [
    { "type": "typst", "sectionName": "= 实验目的", "content": "+ 了解...\\n+ 掌握..." },
    { "type": "typst", "sectionName": "= 实验原理", "content": "..." }
  ]
}
\`\`\`

Valid cell types are: 'typst', 'code', 'table', 'plot'.
If updating an existing section, use the exact same sectionName. If creating a new section, provide a new sectionName.
IMPORTANT: Do NOT use Markdown syntax for headings (like #) or numbered lists (like 1.). Use Typst syntax: '=' for headings, '==' for subheadings, '+' for numbered lists, and '-' for bullet lists.
Also, use Typst math syntax instead of LaTeX (e.g., $a / b$ instead of $\\frac{a}{b}$, $alpha$ instead of $\\alpha$).

Here is the current state of the user's document cells:
${JSON.stringify(currentCells, null, 2)}
`;

      let replyText = "";

      if (process.env.SILICONFLOW_API_KEY) {
        const sfResponse = await fetch('https://api.siliconflow.cn/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.SILICONFLOW_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V3',
            messages: [
              { role: 'system', content: systemInstruction },
              ...messages.map((m: any) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }))
            ]
          })
        });

        if (!sfResponse.ok) {
          const errText = await sfResponse.text();
          throw new Error(`SiliconFlow API Error: ${errText}`);
        }

        const data = await sfResponse.json();
        replyText = data.choices[0].message.content;
      } else {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        
        const formattedMessages = messages.map((m: any) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }]
        }));

        const response = await ai.models.generateContent({
          model: "gemini-2.5-pro",
          contents: formattedMessages,
          config: {
            systemInstruction: systemInstruction,
          }
        });
        replyText = response.text || "";
      }

      res.json({ reply: replyText });
    } catch (error: any) {
      console.error("Chat API error:", error);
      res.status(500).json({ error: error.message || "Chat failed" });
    }
  });

  app.post("/api/generate-cell", async (req, res) => {
    try {
      const { content, type } = req.body;
      if (!content) {
        return res.status(400).json({ error: "No content provided" });
      }

      let skillsContent = '';
      try {
        skillsContent = await fs.readFile(path.join(process.cwd(), "public", "skills.md"), "utf-8");
      } catch (e) {
        console.warn('Could not load skills.md', e);
      }

      const prompt = `You are an expert academic assistant and Typst developer. 
      The user is writing an experiment report using a specific Typst template.
      
      Here is the reference for the Typst template and skills they are using:
      ${skillsContent}
      
      Please improve, expand, or fix the following content based on its type (${type}).
      If it's text, make it more academic and professional.
      If it's code, fix any bugs or add helpful comments.
      If it's typst, ensure it follows the template guidelines strictly.
      
      IMPORTANT: Do NOT use Markdown syntax for headings (like #) or numbered lists (like 1.). Use Typst syntax: '=' for headings, '+' for numbered lists, and '-' for bullet lists.
      Also, use Typst math syntax instead of LaTeX (e.g., $a / b$ instead of $\\frac{a}{b}$).
      
      Return ONLY the improved content, without any markdown code blocks wrapping it unless it's a code cell.
      
      Original content:
      ${content}`;

      let replyText = "";

      if (process.env.SILICONFLOW_API_KEY) {
        const sfResponse = await fetch('https://api.siliconflow.cn/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.SILICONFLOW_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V3',
            messages: [
              { role: 'user', content: prompt }
            ]
          })
        });

        if (!sfResponse.ok) {
          const errText = await sfResponse.text();
          throw new Error(`SiliconFlow API Error: ${errText}`);
        }

        const data = await sfResponse.json();
        replyText = data.choices[0].message.content;
      } else {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        replyText = response.text || "";
      }

      res.json({ reply: replyText });
    } catch (error: any) {
      console.error("Generate Cell API error:", error);
      res.status(500).json({ error: error.message || "Generation failed" });
    }
  });

  app.post("/api/compile", async (req, res) => {
    const { typstCode, configToml } = req.body;
    
    if (!typstCode) {
      return res.status(400).json({ error: "No Typst code provided" });
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "typst-"));
    
    try {
      // Write main.typ
      await fs.writeFile(path.join(tempDir, "main.typ"), typstCode);
      
      // Write config.toml
      if (configToml) {
        await fs.writeFile(path.join(tempDir, "config.toml"), configToml);
      } else {
        await fs.writeFile(path.join(tempDir, "config.toml"), 'name = "Test"\nstudent-id = "123"\ncollege = "Test"\nmajor = "Test"\n');
      }

      // Copy report-template.typ from public
      const templateContent = await fs.readFile(path.join(process.cwd(), "public", "report-template.typ"), "utf-8");
      await fs.writeFile(path.join(tempDir, "report-template.typ"), templateContent);

      // Create a typst-img directory and copy placeholder if needed
      const imgDir = path.join(tempDir, "typst-img");
      await fs.mkdir(imgDir, { recursive: true });
      // We can copy images from public/typst-img if they exist, but for now we'll just let it be.
      // Actually, the template references /typst-img/1773924825701.png. Let's copy the whole public/typst-img if it exists.
      try {
        const publicImgDir = path.join(process.cwd(), "public", "typst-img");
        const files = await fs.readdir(publicImgDir);
        for (const file of files) {
          await fs.copyFile(path.join(publicImgDir, file), path.join(imgDir, file));
        }
      } catch (e) {
        // Ignore if directory doesn't exist
      }

      // Run typst compile
      // The typst binary is in node_modules/.bin/typst
      const typstBin = path.join(process.cwd(), "node_modules", ".bin", "typst");
      
      // Compile to PDF
      await execPromise(`"${typstBin}" compile main.typ main.pdf --root .`, { cwd: tempDir });

      // Read the generated PDF
      const pdfBuffer = await fs.readFile(path.join(tempDir, "main.pdf"));
      
      res.setHeader('Content-Type', 'application/pdf');
      res.send(pdfBuffer);
    } catch (error: any) {
      console.error("Typst compilation error:", error);
      res.status(500).json({ error: error.message || "Compilation failed" });
    } finally {
      // Clean up temp directory
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (e) {
        console.error("Failed to clean up temp dir:", e);
      }
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
