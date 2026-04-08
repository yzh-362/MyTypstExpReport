import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, X, Loader2, FileCode2 } from 'lucide-react';
import Markdown from 'react-markdown';
import { useNotebookStore, Cell } from '../store/useNotebookStore';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatWindowProps {
  onClose: () => void;
  initialMessage?: string;
}

export default function AIChatWindow({ onClose, initialMessage }: AIChatWindowProps) {
  const { cells, setCells } = useNotebookStore();
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: '你好！我是你的实验报告 AI 助手。我可以帮你润色文字、编写 Typst 代码、分析数据，甚至自动生成实验报告。有什么我可以帮你的吗？' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialMessage) {
      handleSend(initialMessage);
    }
  }, [initialMessage]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (overrideInput?: string) => {
    const messageToSend = overrideInput || input.trim();
    if (!messageToSend || isLoading) return;

    if (!overrideInput) setInput('');
    setMessages(prev => [...prev, { role: 'user', content: messageToSend }]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: messageToSend }],
          currentCells: cells
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();
      
      // Check if AI returned a JSON command to update cells
      const replyContent = data.reply;
      const jsonMatch = replyContent.match(/```json\n([\s\S]*?)\n```/);
      
      if (jsonMatch) {
        try {
          const command = JSON.parse(jsonMatch[1]);
          if (command.action === 'update_cells' && Array.isArray(command.cells)) {
            // Merge or replace cells
            const newCells = [...cells];
            command.cells.forEach((newCell: any) => {
              const existingIndex = newCells.findIndex(c => c.sectionName === newCell.sectionName);
              if (existingIndex >= 0) {
                newCells[existingIndex] = { ...newCells[existingIndex], ...newCell };
              } else {
                newCells.push({
                  id: crypto.randomUUID(),
                  type: newCell.type || 'typst',
                  sectionName: newCell.sectionName,
                  content: newCell.content,
                  data: newCell.data
                });
              }
            });
            setCells(newCells);
            
            // Remove the JSON block from the message displayed to user
            const cleanReply = replyContent.replace(/```json\n[\s\S]*?\n```/, '').trim();
            setMessages(prev => [...prev, { role: 'assistant', content: cleanReply || '我已经更新了文档内容！' }]);
            return;
          }
        } catch (e) {
          console.error("Failed to parse AI JSON command", e);
        }
      }

      setMessages(prev => [...prev, { role: 'assistant', content: replyContent }]);
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { role: 'assistant', content: '抱歉，我遇到了一些问题，请稍后再试。' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-l shadow-xl w-80 sm:w-96 flex-shrink-0">
      <div className="flex items-center justify-between p-4 border-b bg-blue-50">
        <div className="flex items-center space-x-2 text-blue-700">
          <Bot className="w-5 h-5" />
          <h3 className="font-semibold">AI 助手</h3>
        </div>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-blue-100 ml-2' : 'bg-gray-100 mr-2'}`}>
                {msg.role === 'user' ? <User className="w-5 h-5 text-blue-600" /> : <Bot className="w-5 h-5 text-gray-600" />}
              </div>
              <div className={`px-4 py-2 rounded-2xl ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-gray-100 text-gray-800 rounded-tl-none'}`}>
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <Markdown>{msg.content}</Markdown>
                </div>
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex max-w-[85%] flex-row">
              <div className="flex-shrink-0 h-8 w-8 rounded-full bg-gray-100 mr-2 flex items-center justify-center">
                <Bot className="w-5 h-5 text-gray-600" />
              </div>
              <div className="px-4 py-2 rounded-2xl bg-gray-100 text-gray-800 rounded-tl-none flex items-center">
                <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t bg-gray-50">
        <div className="flex items-end space-x-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="输入你的问题..."
            className="flex-1 max-h-32 min-h-[40px] p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={1}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
