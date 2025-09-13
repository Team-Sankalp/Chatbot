import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Bot, User } from 'lucide-react';

interface Message {
  id: string;
  content: string;
  isBot: boolean;
  timestamp: Date;
}

interface SubscriptionData {
  users: Array<{
    userId: number;
    name: string;
    phone: string;
    email: string;
    status: string;
  }>;
  subscriptions: Array<{
    subscriptionId: number;
    billingFrequency: string;
    userId: number;
    productId: number;
    status: string;
    startDate: string;
    endDate: string;
    lastBillingDate: string;
  }>;
  plans: Array<{
    productId: number;
    name: string;
    price: number;
    autoRenewalAllowed: boolean;
    status: string;
  }>;
  billing: Array<{
    billingId: number;
    subscriptionId: number;
    amount: number;
    billingDate: string;
    paymentStatus: string;
  }>;
}

const Chatbot = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [subscriptionData, setSubscriptionData] = useState<SubscriptionData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load subscription dataset
    const loadSubscriptionData = async () => {
      try {
        const response = await axios.get('/subscription-dataset.txt');
        const parsedData = parseDataset(response.data);
        setSubscriptionData(parsedData);
        
        // Add welcome message
        const welcomeMessage: Message = {
          id: '1',
          content: "Hello! I'm your subscription analytics assistant. I can help you analyze our subscription data including user statistics, plan performance, billing analytics, and subscription trends. What would you like to know?",
          isBot: true,
          timestamp: new Date()
        };
        setMessages([welcomeMessage]);
      } catch (error) {
        console.error('Error loading subscription data:', error);
        const errorMessage: Message = {
          id: '1',
          content: "Sorry, I'm having trouble loading subscription data. Please try again later.",
          isBot: true,
          timestamp: new Date()
        };
        setMessages([errorMessage]);
      }
    };

    loadSubscriptionData();
  }, []);

  const parseDataset = (dataText: string): SubscriptionData => {
    const lines = dataText.split('\n');
    
    // Parse users data (Page 1)
    const users: SubscriptionData['users'] = [];
    let usersStartIndex = lines.findIndex(line => line.includes('User Id|Name|Phone|Email|Status'));
    if (usersStartIndex !== -1) {
      for (let i = usersStartIndex + 2; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('|') && line.includes('@')) {
          const parts = line.split('|').map(p => p.trim());
          if (parts.length >= 6) {
            users.push({
              userId: parseInt(parts[1]),
              name: parts[2],
              phone: parts[3],
              email: parts[4].replace(/\\/g, ''),
              status: parts[5]
            });
          }
        }
        if (line.includes('## Page') || line.includes('Subscription Id')) break;
      }
    }

    
    // Parse subscriptions data (Page 2)
    const subscriptions: SubscriptionData['subscriptions'] = [];
    let subsStartIndex = lines.findIndex(line => line.includes('Subscription Id|billing frequency'));
    if (subsStartIndex !== -1) {
      for (let i = subsStartIndex + 2; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('|') && line.split('|').length >= 10) {
          const parts = line.split('|').map(p => p.trim());
          subscriptions.push({
            subscriptionId: parseInt(parts[1]),
            billingFrequency: parts[2],
            userId: parseInt(parts[3]),
            productId: parseInt(parts[4]),
            status: parts[5],
            startDate: parts[6],
            endDate: parts[7],
            lastBillingDate: parts[8]
          });
        }
        if (line.includes('## Page 3')) break;
      }
    }

    // Parse plans data (Page 3)
    const plans: SubscriptionData['plans'] = [];
    let plansStartIndex = lines.findIndex(line => line.includes('Product Id|Name|Price|Auto Renewal'));
    if (plansStartIndex !== -1) {
      for (let i = plansStartIndex + 2; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('|') && line.split('|').length >= 6) {
          const parts = line.split('|').map(p => p.trim());
          plans.push({
            productId: parseInt(parts[1]),
            name: parts[2],
            price: parseFloat(parts[3]),
            autoRenewalAllowed: parts[4] === 'Yes',
            status: parts[5]
          });
        }
        if (line.includes('## Page 4')) break;
      }
    }

    // Parse billing data (Page 5)
    const billing: SubscriptionData['billing'] = [];
    let billingStartIndex = lines.findIndex(line => line.includes('billing_id|subscription_id|amount'));
    if (billingStartIndex !== -1) {
      for (let i = billingStartIndex + 2; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('|') && line.split('|').length >= 6) {
          const parts = line.split('|').map(p => p.trim());
          billing.push({
            billingId: parseInt(parts[1]),
            subscriptionId: parseInt(parts[2]),
            amount: parseFloat(parts[3]),
            billingDate: parts[4],
            paymentStatus: parts[5]
          });
        }
      }
    }

    return { users, subscriptions, plans, billing };
  };

  useEffect(() => {
    // Scroll to bottom when new messages are added
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  const generateBotResponse = (userQuery: string): string => {
    if (!subscriptionData) {
      return "I'm still loading subscription data. Please try again in a moment.";
    }

    const query = userQuery.toLowerCase();

    // User statistics
    if (query.includes('user') && (query.includes('total') || query.includes('count') || query.includes('how many'))) {
      const totalUsers = subscriptionData.users.length;
      const activeUsers = subscriptionData.users.filter(u => u.status === 'active').length;
      const inactiveUsers = totalUsers - activeUsers;
      return `We have ${totalUsers} total users in the system:\n• ${activeUsers} active users (${Math.round(activeUsers/totalUsers*100)}%)\n• ${inactiveUsers} inactive users (${Math.round(inactiveUsers/totalUsers*100)}%)`;
    }

    // Subscription statistics
    if ((query.includes('subscription') || query.includes('sub')) && (query.includes('total') || query.includes('count') || query.includes('how many'))) {
      const totalSubs = subscriptionData.subscriptions.length;
      const activeSubs = subscriptionData.subscriptions.filter(s => s.status === 'active').length;
      const pausedSubs = subscriptionData.subscriptions.filter(s => s.status === 'PAUSED').length;
      return `We have ${totalSubs} total subscriptions:\n• ${activeSubs} active subscriptions (${Math.round(activeSubs/totalSubs*100)}%)\n• ${pausedSubs} paused subscriptions (${Math.round(pausedSubs/totalSubs*100)}%)`;
    }

    // Plan statistics
    if (query.includes('plan') && (query.includes('total') || query.includes('count') || query.includes('popular') || query.includes('most'))) {
      const totalPlans = subscriptionData.plans.length;
      const avgPrice = subscriptionData.plans.reduce((sum, p) => sum + p.price, 0) / totalPlans;
      const mostExpensive = subscriptionData.plans.reduce((max, p) => p.price > max.price ? p : max);
      const cheapest = subscriptionData.plans.reduce((min, p) => p.price < min.price ? p : min);
      
      return `We offer ${totalPlans} subscription plans:\n• Average price: $${avgPrice.toFixed(2)}\n• Most expensive: ${mostExpensive.name} at $${mostExpensive.price}\n• Cheapest: ${cheapest.name} at $${cheapest.price}`;
    }

    // Billing statistics
    if (query.includes('billing') || query.includes('payment') || query.includes('revenue')) {
      const totalBilling = subscriptionData.billing.length;
      const paidBills = subscriptionData.billing.filter(b => b.paymentStatus === 'paid').length;
      const failedBills = subscriptionData.billing.filter(b => b.paymentStatus === 'failed').length;
      const pendingBills = subscriptionData.billing.filter(b => b.paymentStatus === 'pending').length;
      const totalRevenue = subscriptionData.billing
        .filter(b => b.paymentStatus === 'paid')
        .reduce((sum, b) => sum + b.amount, 0);
      
      return `Billing Analytics:\n• Total transactions: ${totalBilling}\n• Paid: ${paidBills} (${Math.round(paidBills/totalBilling*100)}%)\n• Failed: ${failedBills} (${Math.round(failedBills/totalBilling*100)}%)\n• Pending: ${pendingBills} (${Math.round(pendingBills/totalBilling*100)}%)\n• Total revenue from paid bills: $${totalRevenue.toFixed(2)}`;
    }

    // Billing frequency analysis
    if (query.includes('monthly') || query.includes('yearly') || query.includes('frequency')) {
      const monthly = subscriptionData.subscriptions.filter(s => s.billingFrequency === 'monthly').length;
      const yearly = subscriptionData.subscriptions.filter(s => s.billingFrequency === 'yearly').length;
      const total = monthly + yearly;
      return `Billing Frequency Distribution:\n• Monthly subscriptions: ${monthly} (${Math.round(monthly/total*100)}%)\n• Yearly subscriptions: ${yearly} (${Math.round(yearly/total*100)}%)\n\nYearly subscriptions typically indicate higher customer commitment.`;
    }

    // Auto-renewal analysis
    if (query.includes('auto') || query.includes('renewal') || query.includes('renew')) {
      const autoRenewalPlans = subscriptionData.plans.filter(p => p.autoRenewalAllowed).length;
      const totalPlans = subscriptionData.plans.length;
      return `Auto-Renewal Analysis:\n• ${autoRenewalPlans} out of ${totalPlans} plans allow auto-renewal (${Math.round(autoRenewalPlans/totalPlans*100)}%)\n• This helps reduce churn and improves customer retention.`;
    }

    // Specific plan query
    const planMatch = query.match(/plan(\d+)/);
    if (planMatch) {
      const planNum = parseInt(planMatch[1]);
      const plan = subscriptionData.plans.find(p => p.productId === planNum);
      if (plan) {
        const subscriberCount = subscriptionData.subscriptions.filter(s => s.productId === planNum).length;
        return `${plan.name} Details:\n• Price: $${plan.price}\n• Auto-renewal: ${plan.autoRenewalAllowed ? 'Yes' : 'No'}\n• Status: ${plan.status}\n• Current subscribers: ${subscriberCount}`;
      }
    }

    // Performance metrics
    if (query.includes('performance') || query.includes('metrics') || query.includes('kpi')) {
      const activeSubRate = (subscriptionData.subscriptions.filter(s => s.status === 'active').length / subscriptionData.subscriptions.length * 100).toFixed(1);
      const paymentSuccessRate = (subscriptionData.billing.filter(b => b.paymentStatus === 'paid').length / subscriptionData.billing.length * 100).toFixed(1);
      const userActivationRate = (subscriptionData.users.filter(u => u.status === 'active').length / subscriptionData.users.length * 100).toFixed(1);
      
      return `Key Performance Metrics:\n• Active subscription rate: ${activeSubRate}%\n• Payment success rate: ${paymentSuccessRate}%\n• User activation rate: ${userActivationRate}%\n\nThese metrics help track business health and customer satisfaction.`;
    }

    // Recent activity
    if (query.includes('recent') || query.includes('latest') || query.includes('new')) {
      const recentBilling = subscriptionData.billing
        .sort((a, b) => new Date(b.billingDate).getTime() - new Date(a.billingDate).getTime())
        .slice(0, 5);
      
      return `Recent Billing Activity (Last 5 transactions):\n${recentBilling.map(b => 
        `• $${b.amount} - ${b.paymentStatus} (${b.billingDate})`
      ).join('\n')}`;
    }

    // Default response
    return `I can help you analyze our subscription data. Try asking about:

📊 **Statistics**: "How many users do we have?", "Show subscription count"
💰 **Revenue**: "What's our total revenue?", "Show billing analytics"  
📈 **Performance**: "Show performance metrics", "What's our success rate?"
📅 **Frequency**: "Monthly vs yearly subscriptions"
🔄 **Renewals**: "Auto-renewal statistics"
📋 **Plans**: "Tell me about Plan15", "Most popular plans"
⏰ **Recent**: "Show recent activity"

What specific data would you like to explore?`;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputValue,
      isBot: false,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    // Simulate thinking time
    setTimeout(() => {
      const botResponse = generateBotResponse(inputValue);
      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: botResponse,
        isBot: true,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botMessage]);
      setIsLoading(false);
    }, 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <Card className="h-[80vh] flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-6 w-6" />
            Subscription Assistant
          </CardTitle>
        </CardHeader>
        
        <CardContent className="flex-1 flex flex-col gap-4">
          <ScrollArea ref={scrollAreaRef} className="flex-1 pr-4">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex items-start gap-3 ${
                    message.isBot ? 'justify-start' : 'justify-end'
                  }`}
                >
                  {message.isBot && (
                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary-foreground" />
                    </div>
                  )}
                  
                  <div
                    className={`max-w-[70%] p-3 rounded-lg whitespace-pre-line ${
                      message.isBot
                        ? 'bg-muted text-foreground'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    {message.content}
                  </div>

                  {!message.isBot && (
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                      <User className="h-4 w-4 text-secondary-foreground" />
                    </div>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div className="bg-muted p-3 rounded-lg">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me about subscription plans, pricing, features..."
              className="flex-1"
              disabled={isLoading}
            />
            <Button 
              onClick={handleSendMessage} 
              disabled={!inputValue.trim() || isLoading}
              size="icon"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Chatbot;