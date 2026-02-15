'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { FaUniversity, FaRegCreditCard, FaFileAlt, FaClipboardList, FaDollarSign, FaHeadset, FaQuestionCircle, FaPaperPlane, FaRedo, FaCheckCircle, FaComments, FaShieldAlt } from 'react-icons/fa'

// ---------- Constants ----------

const MANAGER_AGENT_ID = '6991dd0d83535abf424bf423'

const SUB_AGENTS = [
  { name: 'Account Types Specialist', id: '6991dcee23b609c5bc7336d3', purpose: 'Account types and features' },
  { name: 'Document Requirements Specialist', id: '6991dcee197e042c402253a9', purpose: 'Required documents for opening' },
  { name: 'Application Status Specialist', id: '6991dcef83535abf424bf421', purpose: 'Track application progress' },
  { name: 'Fee Structure Specialist', id: '6991dcef3dba5127c811dfa1', purpose: 'Fees, charges, and pricing' },
  { name: 'Technical Support Specialist', id: '6991dcef6f5745f9a227c082', purpose: 'Technical issues and troubleshooting' },
]

const FEATURE_CARDS = [
  { label: 'Account Types', icon: FaRegCreditCard, description: 'Checking, savings, CDs, and more', color: '#CC0000' },
  { label: 'Documents Required', icon: FaFileAlt, description: 'IDs, proofs, and paperwork needed', color: '#012169' },
  { label: 'Application Status', icon: FaClipboardList, description: 'Track your application progress', color: '#CC0000' },
  { label: 'Fee Structure', icon: FaDollarSign, description: 'Account fees and charges explained', color: '#012169' },
  { label: 'Technical Support', icon: FaHeadset, description: 'Help with online applications', color: '#CC0000' },
  { label: 'General Inquiry', icon: FaQuestionCircle, description: 'Any other account opening questions', color: '#012169' },
]

const QUICK_CHIPS = [
  { label: 'Account Types', message: 'What types of accounts can I open at Bank of America?' },
  { label: 'Documents Needed', message: 'What documents do I need to open a bank account?' },
  { label: 'Check Status', message: 'How can I check my account application status?' },
  { label: 'Fees & Charges', message: 'What are the fees for Bank of America accounts?' },
  { label: 'Technical Help', message: 'I\'m having technical issues with the online application' },
]

const FEATURE_TO_MESSAGE: Record<string, string> = {
  'Account Types': 'What types of accounts can I open at Bank of America?',
  'Documents Required': 'What documents do I need to open a bank account?',
  'Application Status': 'How can I check my account application status?',
  'Fee Structure': 'What are the fees for Bank of America accounts?',
  'Technical Support': 'I\'m having technical issues with the online application',
  'General Inquiry': 'I have a general question about opening an account at Bank of America.',
}

// ---------- Types ----------

interface ChatMessage {
  id: string
  text: string
  sender: 'user' | 'agent'
  specialist?: string
  category?: string
  timestamp: string
}

// ---------- Helpers ----------

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'id-' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ---------- Sub-Components ----------

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-4 py-2">
      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#CC0000' }}>
        <FaComments className="text-white text-xs" />
      </div>
      <div className="rounded-2xl rounded-tl-sm px-4 py-3" style={{ backgroundColor: '#F0F0F0' }}>
        <p className="text-xs mb-2" style={{ color: '#666' }}>Specialist is reviewing your inquiry...</p>
        <div className="flex gap-1.5">
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#CC0000', animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#CC0000', animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#CC0000', animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function SpecialistBadge({ specialist, category }: { specialist?: string; category?: string }) {
  if (!specialist && !category) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5 mb-1">
      {specialist ? (
        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: '#012169' }}>
          <FaShieldAlt className="text-[9px]" />
          {specialist}
        </span>
      ) : null}
      {category ? (
        <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: '#E8E8E8', color: '#555' }}>
          {category}
        </span>
      ) : null}
    </div>
  )
}

function AgentInfoPanel() {
  return (
    <div className="mx-auto max-w-[800px] px-4 pb-4">
      <div className="rounded-xl border p-4" style={{ backgroundColor: '#FAFAFA', borderColor: '#E0E0E0' }}>
        <div className="flex items-center gap-2 mb-3">
          <FaShieldAlt style={{ color: '#012169' }} className="text-sm" />
          <h3 className="text-sm font-semibold" style={{ color: '#012169' }}>Powered by Specialist Agents</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <div className="flex items-center gap-2 text-xs p-2 rounded-lg" style={{ backgroundColor: '#FFF', border: '1px solid #EEE' }}>
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: '#28A745' }} />
            <span style={{ color: '#333' }}>Customer Service Manager</span>
          </div>
          {SUB_AGENTS.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 text-xs p-2 rounded-lg" style={{ backgroundColor: '#FFF', border: '1px solid #EEE' }}>
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: '#28A745' }} />
              <span style={{ color: '#333' }}>{agent.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- Main Page ----------

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [userId, setUserId] = useState('')
  const [showSample, setShowSample] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const chatContainerRef = useRef<HTMLDivElement>(null)

  // Initialize session and user IDs on mount
  useEffect(() => {
    setSessionId(generateId())
    setUserId(generateId())
  }, [])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isLoading])

  // Sample data
  useEffect(() => {
    if (showSample && messages.length === 0) {
      const now = new Date()
      const sampleMessages: ChatMessage[] = [
        {
          id: generateId(),
          text: 'What types of accounts can I open at Bank of America?',
          sender: 'user',
          timestamp: new Date(now.getTime() - 300000).toISOString(),
        },
        {
          id: generateId(),
          text: '**Bank of America offers a variety of account types** to meet your financial needs:\n\n### Checking Accounts\n- **Advantage SafePass Banking** - Basic everyday checking with no minimum balance\n- **Advantage Plus Banking** - Enhanced checking with interest-earning potential\n- **Advantage Relationship Banking** - Premium checking with preferred rates\n\n### Savings Accounts\n- **Advantage Savings** - Standard savings with competitive rates\n- **Rewards Money Market Savings** - Higher rates for larger balances\n\n### Certificates of Deposit (CDs)\n- Terms from 7 days to 10 years\n- Fixed and variable rate options available\n\nWould you like more details on any specific account type?',
          sender: 'agent',
          specialist: 'Account Types Specialist',
          category: 'Account Types',
          timestamp: new Date(now.getTime() - 295000).toISOString(),
        },
        {
          id: generateId(),
          text: 'What documents do I need to open a checking account?',
          sender: 'user',
          timestamp: new Date(now.getTime() - 200000).toISOString(),
        },
        {
          id: generateId(),
          text: 'To open a checking account at Bank of America, you will need the following documents:\n\n### Primary Identification (one required)\n- **Valid government-issued photo ID** (driver\'s license, state ID, or passport)\n- U.S. military ID\n\n### Secondary Verification\n- **Social Security Number (SSN)** or Individual Taxpayer Identification Number (ITIN)\n- **Date of birth**\n\n### Proof of Address\n- Utility bill, lease agreement, or bank statement dated within the last 60 days\n\n### Initial Deposit\n- Minimum opening deposit varies by account type (typically $25-$100)\n\nYou can apply online, by phone, or visit a local branch. Would you like help starting your application?',
          sender: 'agent',
          specialist: 'Document Requirements Specialist',
          category: 'Documents',
          timestamp: new Date(now.getTime() - 195000).toISOString(),
        },
        {
          id: generateId(),
          text: 'What are the monthly fees?',
          sender: 'user',
          timestamp: new Date(now.getTime() - 100000).toISOString(),
        },
        {
          id: generateId(),
          text: 'Here is a summary of **monthly maintenance fees** for Bank of America checking accounts:\n\n1. **Advantage SafePass Banking** - $4.95/month (waivable for students under 24 or with qualifying direct deposit)\n2. **Advantage Plus Banking** - $12/month (waivable with $1,500+ minimum daily balance or $250+ qualifying direct deposits)\n3. **Advantage Relationship Banking** - $25/month (waivable with $20,000+ combined balances in linked Bank of America accounts)\n\n### Ways to Avoid Monthly Fees\n- Set up qualifying direct deposits\n- Maintain minimum balance requirements\n- Enroll in Preferred Rewards program\n- Student accounts (under age 24)\n\nAll accounts include free online and mobile banking, bill pay, and Zelle transfers.',
          sender: 'agent',
          specialist: 'Fee Structure Specialist',
          category: 'Fees',
          timestamp: new Date(now.getTime() - 95000).toISOString(),
        },
      ]
      setMessages(sampleMessages)
    }
    if (!showSample) {
      setMessages([])
    }
  }, [showSample])

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || isLoading) return

    const userMsg: ChatMessage = {
      id: generateId(),
      text: messageText.trim(),
      sender: 'user',
      timestamp: new Date().toISOString(),
    }

    setMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const result = await callAIAgent(messageText.trim(), MANAGER_AGENT_ID, {
        user_id: userId,
        session_id: sessionId,
      })

      let responseText = 'I apologize, I could not process your request. Please try again.'
      let specialist = 'Customer Service Manager'
      let category = 'General'

      if (result.success) {
        const agentResult = result?.response?.result ?? {}

        responseText =
          agentResult?.response ??
          agentResult?.text ??
          agentResult?.message ??
          result?.response?.message ??
          'I apologize, I could not process your request. Please try again.'

        specialist = agentResult?.specialist ?? 'Customer Service Manager'
        category = agentResult?.category ?? 'General'
      } else {
        responseText = result?.error ?? result?.response?.message ?? 'I apologize, an error occurred. Please try again.'
      }

      const agentMsg: ChatMessage = {
        id: generateId(),
        text: typeof responseText === 'string' ? responseText : JSON.stringify(responseText),
        sender: 'agent',
        specialist,
        category,
        timestamp: new Date().toISOString(),
      }

      setMessages(prev => [...prev, agentMsg])
    } catch {
      const errorMsg: ChatMessage = {
        id: generateId(),
        text: 'I apologize, there was a connection error. Please try again.',
        sender: 'agent',
        specialist: 'System',
        category: 'Error',
        timestamp: new Date().toISOString(),
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [isLoading, userId, sessionId])

  const handleSend = useCallback(() => {
    sendMessage(inputValue)
  }, [inputValue, sendMessage])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const handleNewConversation = useCallback(() => {
    setMessages([])
    setInputValue('')
    setIsLoading(false)
    setSessionId(generateId())
    setShowSample(false)
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [])

  const handleFeatureCardClick = useCallback((label: string) => {
    const msg = FEATURE_TO_MESSAGE[label]
    if (msg) {
      sendMessage(msg)
    }
  }, [sendMessage])

  const handleChipClick = useCallback((message: string) => {
    sendMessage(message)
  }, [sendMessage])

  const hasMessages = messages.length > 0

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F5F5F5' }}>
      {/* Header */}
      <header className="sticky top-0 z-50 shadow-lg" style={{ background: 'linear-gradient(135deg, #CC0000 0%, #990000 100%)' }}>
        <div className="max-w-[800px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <FaUniversity className="text-white text-lg" />
            </div>
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">Bank of America</h1>
              <p className="text-white/80 text-xs">Account Opening Support</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Sample Data Toggle */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-white/80 text-xs font-medium">Sample Data</span>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={showSample}
                  onChange={(e) => setShowSample(e.target.checked)}
                  className="sr-only"
                />
                <div className={`w-9 h-5 rounded-full transition-colors duration-200 ${showSample ? 'bg-white' : 'bg-white/30'}`} onClick={() => setShowSample(!showSample)}>
                  <div className={`w-4 h-4 rounded-full transition-transform duration-200 absolute top-0.5 ${showSample ? 'translate-x-[18px]' : 'translate-x-0.5'}`} style={{ backgroundColor: showSample ? '#CC0000' : '#FFF' }} />
                </div>
              </div>
            </label>
            {/* Session Indicator */}
            <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-white text-xs font-medium">Active</span>
            </div>
            {/* New Conversation */}
            {hasMessages && (
              <button
                onClick={handleNewConversation}
                className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 rounded-full px-3 py-1.5 transition-colors duration-200"
                title="New Conversation"
              >
                <FaRedo className="text-white text-xs" />
                <span className="text-white text-xs font-medium hidden sm:inline">New Chat</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col max-w-[800px] w-full mx-auto">
        <div ref={chatContainerRef} className="flex-1 overflow-y-auto pb-4">
          {/* Welcome Section - shown when no messages */}
          {!hasMessages && (
            <div className="px-4 py-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center shadow-md" style={{ backgroundColor: '#CC0000' }}>
                  <FaUniversity className="text-white text-2xl" />
                </div>
                <h2 className="text-2xl font-bold mb-2" style={{ color: '#012169' }}>
                  Welcome to Bank of America Account Opening Support
                </h2>
                <p className="text-sm max-w-md mx-auto" style={{ color: '#666' }}>
                  How can we help you today? Choose a topic below or type your question.
                </p>
              </div>

              {/* Feature Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
                {FEATURE_CARDS.map((card) => {
                  const Icon = card.icon
                  return (
                    <button
                      key={card.label}
                      onClick={() => handleFeatureCardClick(card.label)}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white border border-gray-200 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 group"
                    >
                      <div className="w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-200" style={{ backgroundColor: card.color + '15' }}>
                        <Icon className="text-lg transition-colors duration-200" style={{ color: card.color }} />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-semibold" style={{ color: '#012169' }}>{card.label}</p>
                        <p className="text-[10px] mt-0.5" style={{ color: '#888' }}>{card.description}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Messages */}
          {hasMessages && (
            <div className="px-4 pt-4 space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.sender === 'agent' && (
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mr-2 mt-1" style={{ backgroundColor: '#CC0000' }}>
                      <FaComments className="text-white text-xs" />
                    </div>
                  )}
                  <div className={`max-w-[75%] ${msg.sender === 'user' ? '' : ''}`}>
                    {msg.sender === 'agent' && (
                      <SpecialistBadge specialist={msg.specialist} category={msg.category} />
                    )}
                    <div
                      className={`px-4 py-3 ${msg.sender === 'user' ? 'rounded-2xl rounded-tr-sm text-white' : 'rounded-2xl rounded-tl-sm'}`}
                      style={{
                        backgroundColor: msg.sender === 'user' ? '#012169' : '#F0F0F0',
                        color: msg.sender === 'user' ? '#FFFFFF' : '#1A1A1A',
                      }}
                    >
                      {msg.sender === 'agent' ? renderMarkdown(msg.text) : (
                        <p className="text-sm leading-relaxed">{msg.text}</p>
                      )}
                    </div>
                    <p className={`text-[10px] mt-1 px-1 ${msg.sender === 'user' ? 'text-right' : 'text-left'}`} style={{ color: '#999' }}>
                      {formatTime(msg.timestamp)}
                    </p>
                  </div>
                  {msg.sender === 'user' && (
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ml-2 mt-1" style={{ backgroundColor: '#012169' }}>
                      <span className="text-white text-xs font-bold">You</span>
                    </div>
                  )}
                </div>
              ))}

              {/* Typing Indicator */}
              {isLoading && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Scroll anchor for welcome view */}
          {!hasMessages && <div ref={messagesEndRef} />}
        </div>

        {/* Quick Select Chips */}
        <div className="px-4 py-2 border-t" style={{ borderColor: '#E8E8E8', backgroundColor: '#FAFAFA' }}>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                onClick={() => handleChipClick(chip.message)}
                disabled={isLoading}
                className="flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded-full border transition-all duration-200 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ borderColor: '#012169', color: '#012169', backgroundColor: '#FFFFFF' }}
                onMouseEnter={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.backgroundColor = '#CC0000'
                    e.currentTarget.style.borderColor = '#CC0000'
                    e.currentTarget.style.color = '#FFFFFF'
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#FFFFFF'
                  e.currentTarget.style.borderColor = '#012169'
                  e.currentTarget.style.color = '#012169'
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Area */}
        <div className="px-4 py-3 border-t" style={{ borderColor: '#E0E0E0', backgroundColor: '#FFFFFF' }}>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder="Type your question about account opening..."
              className="flex-1 text-sm px-4 py-2.5 rounded-full border outline-none transition-all duration-200 focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: '#D0D0D0', color: '#333' }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#CC0000'; e.currentTarget.style.boxShadow = '0 0 0 2px rgba(204,0,0,0.15)' }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#D0D0D0'; e.currentTarget.style.boxShadow = 'none' }}
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !inputValue.trim()}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-md"
              style={{ backgroundColor: '#CC0000' }}
            >
              {isLoading ? (
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <FaPaperPlane className="text-sm" />
              )}
            </button>
          </div>
        </div>
      </main>

      {/* Agent Info Panel */}
      <AgentInfoPanel />
    </div>
  )
}
