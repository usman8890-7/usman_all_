'use client';

import * as React from 'react';
import LandingLayout from '../layouts/LandingLayout';
import { motion } from 'framer-motion';
import { 
  Bot, 
  ArrowRight, 
  Check, 
  Shield, 
  Zap, 
  Globe, 
  FileText, 
  Cpu, 
  LineChart, 
  MessageSquare,
  Users,
  Star,
  Sparkles
} from 'lucide-react';
import { Button, Card, Accordion } from '../components/ui/core';
import Link from 'next/link';
import { cn } from '../lib/utils';

export default function LandingPage() {
  const [billingPeriod, setBillingPeriod] = React.useState<'monthly' | 'yearly'>('monthly');

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15
      }
    }
  };

  const itemVariants = {
    hidden: { y: 25, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { type: 'spring', duration: 0.6 }
    }
  } as const;

  const features = [
    {
      title: 'Real-time Vector RAG',
      desc: 'Connect custom documents and databases. Retrieve contextual data instantly using advanced embeddings.',
      icon: DatabaseIcon,
    },
    {
      title: 'Automated Site Crawler',
      desc: 'Input URLs and sync site data automatically. Strip HTML markup and index pages dynamically.',
      icon: GlobeIcon,
    },
    {
      title: 'Deep Fine-Tuning Queue',
      desc: 'Fine-tune pre-trained models on specialized customer support responses with detailed execution logs.',
      icon: CpuIcon,
    },
    {
      title: 'Advanced Analytics',
      desc: 'Track response times, message volume, and accuracy metrics with customizable dashboards.',
      icon: ChartIcon,
    },
    {
      title: 'Secured Sandbox',
      desc: 'SOC2 compliant environment with active API keys encryption and granular data policies.',
      icon: ShieldIcon,
    },
    {
      title: 'Collapsible Chat Widget',
      desc: 'Deploy floating support icons with typing indicators, attachments support, and online states.',
      icon: ChatIcon,
    }
  ];

  const [faqs, setFaqs] = React.useState<{ id: string; title: string; content: string }[]>([
    {
      id: 'f-1',
      title: 'How does the Website Crawler work?',
      content: 'You simply input the starting URL. Our system recursively walks pages, parses the text contents, strips excess scripts/HTML boilerplate, creates embeddings, and updates your vector database index in under 60 seconds.'
    },
    {
      id: 'f-2',
      title: 'Can we self-host our vector indexes?',
      content: 'Yes. While we offer a cloud-managed index, our Enterprise Tier supports integrating your own Pinecone, Qdrant, or pgvector database instance directly.'
    },
    {
      id: 'f-3',
      title: 'What data formats do you support for upload?',
      content: 'We support PDF, DOCX, CSV, Excel, TXT, and Markdown files. Each document is chunked based on your specific paragraph/token limit preferences.'
    },
    {
      id: 'f-4',
      title: 'Is there a limit on API queries?',
      content: 'The Pro plan offers up to 50,000 monthly API queries. The Enterprise plan has custom limits tailored to your transaction volumes with high-throughput priority.'
    }
  ]);

  React.useEffect(() => {
    import('../services/faq.service').then(({ FAQService }) => {
      FAQService.getFAQs(undefined, 'All', 1, 20).then((res) => {
        if (res.data && res.data.length > 0) {
          const mapped = res.data
            .filter(f => f.status === 'active')
            .map((f) => ({
              id: f.id,
              title: f.question,
              content: f.answer,
            }));
          setFaqs(mapped);
        }
      });
    });
  }, []);

  return (
    <LandingLayout>
      {/* Hero Section */}
      <section className="relative pt-20 pb-24 md:py-32 overflow-hidden px-6 md:px-12 max-w-7xl mx-auto flex flex-col items-center">
        {/* Mesh Background Gradients */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/20 blur-[120px] rounded-full -z-10 animate-pulse-slow" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-secondary/20 blur-[120px] rounded-full -z-10" />

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="text-center max-w-3.5xl"
        >
          {/* Badge */}
          <motion.div variants={itemVariants} className="inline-flex items-center space-x-1.5 bg-primary/10 border border-primary/25 rounded-full px-3 py-1 mb-6 text-xs text-primary font-semibold">
            <SparklesIcon />
            <span>Next.js 15 App Router Supported</span>
          </motion.div>

          {/* Headline */}
          <motion.h1 
            variants={itemVariants}
            className="text-4xl sm:text-6xl font-extrabold tracking-tight text-text-main mb-6 leading-tight"
          >
            Power Your Support with{' '}
            <span className="bg-linear-to-r from-primary to-secondary bg-clip-text text-transparent">
              Enterprise AI
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p 
            variants={itemVariants}
            className="text-base sm:text-lg text-text-muted mb-8 max-w-2xl mx-auto leading-relaxed"
          >
            Deploy secure, contextual AI agents. Automatically crawl domains, index PDF manuals, monitor training queues, and embed floating chat widgets on any web app.
          </motion.p>

          {/* CTAs */}
          <motion.div 
            variants={itemVariants}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
          >
            <Link href="/dashboard">
              <Button size="lg" className="w-full sm:w-auto space-x-2">
                <span>Start Free Console</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/auth/register">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                Request API Demo
              </Button>
            </Link>
          </motion.div>
        </motion.div>

        {/* Dashboard Mockup Visual */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, type: 'spring', duration: 0.8 }}
          className="relative w-full max-w-5xl rounded-lg border border-border-light shadow-2xl overflow-hidden glass p-2 md:p-3"
        >
          <div className="rounded-md border border-border-light/40 overflow-hidden bg-slate-950">
            {/* Header circles */}
            <div className="bg-slate-900 px-4 py-3 flex items-center space-x-2 border-b border-slate-800">
              <div className="w-3 h-3 rounded-full bg-rose-500/80" />
              <div className="w-3 h-3 rounded-full bg-amber-500/80" />
              <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
              <div className="flex-1 flex justify-center">
                <div className="bg-slate-950 px-6 py-0.5 rounded-full text-[10px] text-slate-500 border border-slate-800">
                  console.enterprise-ai.com/dashboard
                </div>
              </div>
            </div>
            {/* Mock screenshot fallback or graphic markup */}
            <div className="h-[350px] md:h-[480px] bg-slate-950 relative flex flex-col">
              <div className="flex-1 flex">
                {/* Mini sidebar */}
                <div className="w-12 md:w-16 border-r border-slate-900 bg-slate-950 p-2 space-y-4 flex flex-col items-center">
                  <div className="w-8 h-8 rounded-sm bg-primary/20 flex items-center justify-center"><Bot className="w-4 h-4 text-primary" /></div>
                  <div className="w-6 h-6 rounded-sm bg-slate-900" />
                  <div className="w-6 h-6 rounded-sm bg-slate-900" />
                  <div className="w-6 h-6 rounded-sm bg-slate-900" />
                </div>
                {/* Content grid */}
                <div className="flex-1 p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="md:col-span-2 space-y-4">
                    <div className="bg-slate-900/60 p-4 border border-slate-800/80 rounded-sm space-y-3">
                      <div className="h-4 bg-slate-800 rounded-xs w-1/3" />
                      <div className="h-28 bg-slate-950/80 border border-slate-900 rounded-sm flex items-center justify-center">
                        {/* Fake Line Chart */}
                        <div className="flex items-end space-x-2.5 h-16 w-3/4">
                          {[30, 45, 35, 60, 50, 75, 65, 80, 95].map((h, i) => (
                            <div key={i} className="bg-primary/80 rounded-xs w-full transition-all" style={{ height: `${h}%` }} />
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-900/60 p-4 border border-slate-800/80 rounded-sm space-y-2">
                        <div className="h-3 bg-slate-800 rounded-xs w-1/2" />
                        <div className="text-xl font-bold text-white mt-1">94.6%</div>
                      </div>
                      <div className="bg-slate-900/60 p-4 border border-slate-800/80 rounded-sm space-y-2">
                        <div className="h-3 bg-slate-800 rounded-xs w-1/2" />
                        <div className="text-xl font-bold text-white mt-1">48.2k</div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-slate-900/60 p-4 border border-slate-800/80 rounded-sm flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="h-4 bg-slate-800 rounded-xs w-3/4" />
                      <div className="space-y-2">
                        <div className="p-2 bg-slate-950 rounded-sm border border-slate-900 h-10 w-full" />
                        <div className="p-2 bg-primary/20 rounded-sm border border-primary/25 h-10 w-full" />
                      </div>
                    </div>
                    <div className="h-8 bg-primary rounded-sm flex items-center justify-center text-xs text-white font-semibold">
                      Deploy Chatbot Widget
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating graphic overlay items */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            className="absolute top-10 right-[-30px] hidden lg:block bg-bg-surface border border-border-light rounded-sm shadow-xl p-3.5 max-w-xs"
          >
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-emerald-500/10 rounded-full text-emerald-500">
                <Check className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-main">Accuracy Optimized</p>
                <p className="text-[10px] text-text-muted mt-0.5">RAG model hits 94.6% success</p>
              </div>
            </div>
          </motion.div>
          
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut', delay: 0.5 }}
            className="absolute bottom-12 left-[-40px] hidden lg:block bg-bg-surface border border-border-light rounded-sm shadow-xl p-3.5 max-w-xs"
          >
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-blue-500/10 rounded-full text-blue-500">
                <Zap className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-main">Crawler Status</p>
                <p className="text-[10px] text-text-muted mt-0.5">Crawled 124 documents successfully</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* Trusted Companies */}
      <section className="py-12 border-t border-b border-border-light bg-bg-surface/30">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-8">
            Empowering Teams At Leading Global Brands
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16 opacity-50 dark:opacity-40">
            <span className="font-bold text-lg md:text-xl tracking-wider">MICROSOFT</span>
            <span className="font-bold text-lg md:text-xl tracking-wider">SLACK</span>
            <span className="font-bold text-lg md:text-xl tracking-wider">NOTION</span>
            <span className="font-bold text-lg md:text-xl tracking-wider">VERCEL</span>
            <span className="font-bold text-lg md:text-xl tracking-wider">INTERCOM</span>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 md:py-28 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-text-main mb-4">
            Everything You Need for Enterprise Support
          </h2>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
            Avoid complicated scripting. Connect your support data, fine-tune models, and deploy custom widgets inside your apps in under 5 minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <Card key={i} hoverEffect className="space-y-4">
              <div className="p-3 bg-primary/10 rounded-sm text-primary inline-block">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm text-text-main">{f.title}</h3>
              <p className="text-xs text-text-muted leading-relaxed">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* AI Capabilities Showcase */}
      <section id="capabilities" className="py-20 bg-bg-surface border-t border-b border-border-light px-6 md:px-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider block mb-3">AI Engine Features</span>
            <h2 className="text-3xl md:text-4xl font-bold text-text-main mb-6">
              Empower agents with contextual knowledge
            </h2>
            <div className="space-y-6">
              <div className="flex items-start space-x-3.5">
                <div className="p-1 bg-primary/10 rounded-full text-primary shrink-0 mt-0.5">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-text-main">Granular Chunker & Embedder</h4>
                  <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                    Set paragraph splits or token sliding window counts to ensure precision retrieval.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3.5">
                <div className="p-1 bg-primary/10 rounded-full text-primary shrink-0 mt-0.5">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-text-main">Training logs feedback loops</h4>
                  <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                    View execution parameters (epoch, steps, evaluation losses) during fine-tuning.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3.5">
                <div className="p-1 bg-primary/10 rounded-full text-primary shrink-0 mt-0.5">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-text-main">Hybrid Keyword + Semantic Retrieval</h4>
                  <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                    Combines lexical BM25 matching and high-dimensional semantic search to return optimal accuracy.
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="relative flex justify-center">
            {/* Visual AI Stack Box */}
            <div className="w-full max-w-md bg-bg-base border border-border-light rounded-md p-6 shadow-xl space-y-4">
              <h4 className="font-semibold text-xs text-text-main border-b border-border-light pb-2 flex items-center space-x-2">
                <Cpu className="w-4.5 h-4.5 text-primary" />
                <span>Model Param Configurator</span>
              </h4>
              <div className="space-y-3.5">
                <div>
                  <div className="flex justify-between text-[10px] font-medium mb-1">
                    <span className="text-text-muted">Temperature</span>
                    <span className="text-text-main">0.3</span>
                  </div>
                  <div className="h-1 bg-border-light rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-[30%]" />
                  </div>
                </div>
                
                <div>
                  <div className="flex justify-between text-[10px] font-medium mb-1">
                    <span className="text-text-muted">Max Tokens</span>
                    <span className="text-text-main">2,048</span>
                  </div>
                  <div className="h-1 bg-border-light rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-[65%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-medium mb-1">
                    <span className="text-text-muted">Context Window</span>
                    <span className="text-text-main">128k</span>
                  </div>
                  <div className="h-1 bg-border-light rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-[90%]" />
                  </div>
                </div>
              </div>
              <div className="p-3 bg-primary/10 rounded-sm border border-primary/20 text-[10px] text-primary leading-relaxed font-semibold">
                🔥 Custom fine-tuned weights activated: Support-Agent-v12.pt loaded.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Pricing */}
      <section id="pricing" className="py-20 md:py-28 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-text-main mb-4">
            Transparent, Scalable Pricing
          </h2>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed mb-8">
            Choose the plan that suits your team size and support volume. Save 20% on yearly billings.
          </p>

          {/* Toggle switcher */}
          <div className="inline-flex items-center bg-bg-surface border border-border-light p-1 rounded-full shadow-xs">
            <button
              onClick={() => setBillingPeriod('monthly')}
              className={cn(
                "px-4 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer",
                billingPeriod === 'monthly' ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
              )}
            >
              Monthly Billing
            </button>
            <button
              onClick={() => setBillingPeriod('yearly')}
              className={cn(
                "px-4 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer",
                billingPeriod === 'yearly' ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
              )}
            >
              Yearly Billing
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch max-w-5xl mx-auto">
          {/* Card 1 */}
          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-text-main">Free Tier</h3>
              <p className="text-xs text-text-muted">Perfect for exploring and local developer integrations.</p>
              <div className="py-4">
                <span className="text-3xl font-extrabold text-text-main">$0</span>
                <span className="text-xs text-text-muted font-medium"> / month</span>
              </div>
              <ul className="space-y-2.5 text-xs text-text-muted border-t border-border-light pt-4">
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>1 Dynamic Agent</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>100 Crawled Pages</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>500 Message Queries/mo</span></li>
              </ul>
            </div>
            <Link href="/dashboard" className="mt-8">
              <Button variant="outline" className="w-full">Sign Up Free</Button>
            </Link>
          </Card>

          {/* Card 2 */}
          <Card className="flex flex-col justify-between p-6 border-primary ring-2 ring-primary/20 relative">
            <div className="absolute top-[-12px] left-1/2 transform -translate-x-1/2 bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Most Popular
            </div>
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-text-main">Pro Developer</h3>
              <p className="text-xs text-text-muted">For growing startups and scaling production chatbots.</p>
              <div className="py-4">
                <span className="text-3xl font-extrabold text-text-main">
                  {billingPeriod === 'monthly' ? '$49' : '$39'}
                </span>
                <span className="text-xs text-text-muted font-medium"> / month</span>
              </div>
              <ul className="space-y-2.5 text-xs text-text-muted border-t border-border-light pt-4">
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>10 AI Agents</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>2,500 Crawled Pages</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>50,000 queries/mo</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>Premium Integrations</span></li>
              </ul>
            </div>
            <Link href="/dashboard" className="mt-8">
              <Button className="w-full">Get Pro Access</Button>
            </Link>
          </Card>

          {/* Card 3 */}
          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-text-main">Enterprise</h3>
              <p className="text-xs text-text-muted">Dedicated infrastructure, models, and custom rates.</p>
              <div className="py-4">
                <span className="text-3xl font-extrabold text-text-main">Custom</span>
              </div>
              <ul className="space-y-2.5 text-xs text-text-muted border-t border-border-light pt-4">
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>Unlimited Agents</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>Unlimited Crawls & Files</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>Dedicated GPU node</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-500" /><span>SLA Support (15m response)</span></li>
              </ul>
            </div>
            <Link href="/auth/register" className="mt-8">
              <Button variant="outline" className="w-full">Contact Enterprise</Button>
            </Link>
          </Card>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-bg-surface border-t border-b border-border-light px-6 md:px-12">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-2xl md:text-3xl font-bold text-text-main mb-4">
              What support leaders say
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              {
                text: 'Enterprise AI crawler saved us hundreds of engineering hours. We sync our documentation folder, and our bot resolves 70% of tickets automatically.',
                author: 'Jane Doe',
                role: 'VP Support at Vercel'
              },
              {
                text: 'The accuracy audit dashboard is a game-changer. We monitor user ratings and tweak fine-tuning queues all from this stunning interface.',
                author: 'John Smith',
                role: 'CTO at Notion'
              },
              {
                text: 'Deploying the floating widget was incredibly easy. Customizing widget colors and welcome greetings is so clean on the settings panel.',
                author: 'Sarah Jenkins',
                role: 'Director of Product at Intercom'
              }
            ].map((t, i) => (
              <Card key={i} className="flex flex-col justify-between space-y-4 bg-bg-base/40">
                <div className="flex space-x-1">
                  {[...Array(5)].map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-xs text-text-muted italic leading-relaxed">"{t.text}"</p>
                <div>
                  <h5 className="font-semibold text-xs text-text-main">{t.author}</h5>
                  <p className="text-[10px] text-text-muted mt-0.5">{t.role}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs Section */}
      <section id="faq" className="py-20 px-6 md:px-12 max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-text-main mb-4">Frequently Asked Questions</h2>
          <p className="text-xs text-text-muted">Everything you need to know about our RAG vector pipeline.</p>
        </div>
        <Accordion items={faqs} />
      </section>

      {/* Call to Action Banner */}
      <section className="py-16 md:py-24 px-6 md:px-12 max-w-5xl mx-auto text-center mb-12">
        <div className="bg-linear-to-r from-primary/90 to-secondary/95 border border-primary/20 rounded-md p-8 md:p-14 text-white relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 left-0 w-32 h-32 bg-white/5 rounded-full blur-2xl" />
          <div className="relative z-10 space-y-6">
            <h2 className="text-3xl font-bold">Ready to automate your user support?</h2>
            <p className="text-xs md:text-sm text-white/80 max-w-xl mx-auto leading-relaxed">
              Create an account now to access the testing playground. Crawl your first page and configure widgets instantly.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link href="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" className="bg-white text-primary hover:bg-slate-100 shadow-md w-full">
                  <span>Enter Console</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </LandingLayout>
  );
}

// Minimal Icons to prevent large codeblocks
const SparklesIcon = () => <Sparkles className="w-3.5 h-3.5" />;
const DatabaseIcon = (props: any) => <Bot {...props} />;
const GlobeIcon = (props: any) => <Globe {...props} />;
const CpuIcon = (props: any) => <Cpu {...props} />;
const ChartIcon = (props: any) => <LineChart {...props} />;
const ShieldIcon = (props: any) => <Shield {...props} />;
const ChatIcon = (props: any) => <MessageSquare {...props} />;
