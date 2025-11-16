import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Heart, Sparkles, MessageCircle, Dice5, BookHeart, Calendar, Video, Save, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const REACTIONS = ["❤️", "😊", "😂", "🥰", "😍", "🔥", "👏", "🎉"];

const DATE_IDEAS = [
  { title: "Домашний кинотеатр", icon: "🎬", description: "Устройте киновечер с любимыми фильмами" },
  { title: "Пикник в парке", icon: "🧺", description: "Возьмите еду и проведите время на природе" },
  { title: "Готовим вместе", icon: "👨‍🍳", description: "Приготовьте новое блюдо вместе" },
  { title: "Прогулка под звездами", icon: "⭐", description: "Романтическая вечерняя прогулка" },
  { title: "Настольные игры", icon: "🎲", description: "Играйте и веселитесь вместе" },
  { title: "Фотосессия", icon: "📸", description: "Сделайте красивые фото друг друга" }
];

export default function CoupleChat() {
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [partner, setPartner] = useState(null);
  const [message, setMessage] = useState("");
  const [showIceBreakers, setShowIceBreakers] = useState(false);
  const [showDateWheel, setShowDateWheel] = useState(false);
  const [showGames, setShowGames] = useState(false);
  const [loadingIceBreakers, setLoadingIceBreakers] = useState(false);
  const [iceBreakers, setIceBreakers] = useState([]);
  const [selectedReaction, setSelectedReaction] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);

  useEffect(() => {
    loadCoupleData();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const loadCoupleData = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            const coupleData = couples[0];
            setCouple(coupleData);
            
            // Load partner info
            const partnerId = coupleData.user1_id === user.id ? coupleData.user2_id : coupleData.user1_id;
            const partnerProfiles = await base44.entities.UserProfile.filter({ user_id: partnerId });
            if (partnerProfiles.length > 0) {
              setPartner(partnerProfiles[0]);
            }
          }
        }
      }
    } catch (error) {
      console.error("Error loading couple data:", error);
    }
  };

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['coupleMessages', couple?.id],
    queryFn: async () => {
      const msgs = await base44.entities.Message.filter({ match_id: `couple_${couple.id}` });
      return msgs.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    },
    enabled: !!couple?.id,
    refetchInterval: 2000
  });

  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ['upcomingEvents', couple?.id],
    queryFn: async () => {
      const events = await base44.entities.Event.filter({
        organizer_id: couple.id,
        status: "planned"
      });
      
      const now = new Date();
      const upcoming = events.filter(e => new Date(e.event_date) > now);
      return upcoming.sort((a, b) => new Date(a.event_date) - new Date(b.event_date)).slice(0, 3);
    },
    enabled: !!couple?.id
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, type = "text", metadata = null }) => {
      return await base44.entities.Message.create({
        match_id: `couple_${couple.id}`,
        sender_id: userProfile.user_id,
        content,
        type,
        metadata: metadata ? JSON.stringify(metadata) : null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coupleMessages']);
      setMessage("");
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  });

  const generateIceBreakers = async () => {
    setLoadingIceBreakers(true);
    try {
      const prompt = `Generate 3 personalized conversation starters for a couple who have been together for a while.
      
      Make them:
      - Deep and meaningful
      - Fun and lighthearted
      - Creative and unexpected
      
      Topics can include: dreams, memories, future plans, funny scenarios, "what if" questions, appreciation, adventures.
      
      Return 3 different questions that will spark interesting conversations.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            questions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  emoji: { type: "string" }
                }
              }
            }
          }
        }
      });

      setIceBreakers(response.questions);
    } catch (error) {
      console.error("Error generating ice breakers:", error);
    } finally {
      setLoadingIceBreakers(false);
    }
  };

  const handleSendIceBreaker = (question) => {
    sendMessageMutation.mutate({
      content: question,
      type: "ice_breaker"
    });
    setShowIceBreakers(false);
  };

  const handleSpinWheel = () => {
    setSpinning(true);
    
    setTimeout(() => {
      const randomDate = DATE_IDEAS[Math.floor(Math.random() * DATE_IDEAS.length)];
      setSelectedDate(randomDate);
      setSpinning(false);
    }, 2000);
  };

  const handleSendDateIdea = () => {
    if (selectedDate) {
      sendMessageMutation.mutate({
        content: `🎡 Колесо свиданий выбрало: ${selectedDate.icon} ${selectedDate.title}!\n${selectedDate.description}`,
        type: "date_idea",
        metadata: selectedDate
      });
      setShowDateWheel(false);
      setSelectedDate(null);
    }
  };

  const handleSaveToPassport = async (msg) => {
    try {
      await base44.entities.LovePassportEntry.create({
        couple_id: couple.id,
        title: "Момент из чата",
        description: msg.content,
        entry_date: new Date().toISOString().split('T')[0],
        type: "special",
        stamps: ["Chat Memory"]
      });
      
      alert("💝 Сохранено в Love Passport!");
    } catch (error) {
      console.error("Error saving to passport:", error);
    }
  };

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessageMutation.mutate({ content: message });
  };

  const handleReaction = (reaction) => {
    sendMessageMutation.mutate({
      content: reaction,
      type: "reaction"
    });
  };

  if (messagesLoading || !couple || !partner) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-12rem)] flex flex-col">
      {/* Header */}
      <Card className="mb-4 border-none shadow-lg bg-gradient-to-r from-pink-50 to-purple-50">
        <CardHeader className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {userProfile.photos?.[0] && (
                  <img
                    src={userProfile.photos[0]}
                    alt="You"
                    className="w-10 h-10 rounded-full border-2 border-white object-cover"
                  />
                )}
                {partner.photos?.[0] && (
                  <img
                    src={partner.photos[0]}
                    alt="Partner"
                    className="w-10 h-10 rounded-full border-2 border-white object-cover"
                  />
                )}
              </div>
              <div>
                <h2 className="font-semibold text-lg">{couple.couple_name}</h2>
                <p className="text-sm text-gray-500">💕 Чат пары</p>
              </div>
            </div>

            {/* Tools */}
            <div className="flex gap-2">
              {/* Ice Breakers */}
              <Dialog open={showIceBreakers} onOpenChange={setShowIceBreakers}>
                <DialogTrigger asChild>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => !iceBreakers.length && generateIceBreakers()}
                    className="border-purple-300"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    AI темы
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>🎭 Темы для разговора</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    {loadingIceBreakers ? (
                      <div className="text-center py-8">
                        <Sparkles className="w-12 h-12 mx-auto mb-4 text-purple-500 animate-pulse" />
                        <p className="text-gray-600">Генерируем интересные темы...</p>
                      </div>
                    ) : iceBreakers.length > 0 ? (
                      <>
                        {iceBreakers.map((item, index) => (
                          <Card key={index} className="p-4 hover:bg-purple-50 transition-colors cursor-pointer" onClick={() => handleSendIceBreaker(item.question)}>
                            <div className="flex items-start gap-3">
                              <span className="text-2xl">{item.emoji}</span>
                              <p className="flex-1 text-gray-700">{item.question}</p>
                            </div>
                          </Card>
                        ))}
                        <Button
                          onClick={generateIceBreakers}
                          variant="outline"
                          className="w-full"
                        >
                          <RotateCcw className="w-4 h-4 mr-2" />
                          Другие темы
                        </Button>
                      </>
                    ) : null}
                  </div>
                </DialogContent>
              </Dialog>

              {/* Date Wheel */}
              <Dialog open={showDateWheel} onOpenChange={setShowDateWheel}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="border-pink-300">
                    <Dice5 className="w-4 h-4 mr-2" />
                    Колесо
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>🎡 Колесо свиданий</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="text-center py-8">
                      {!spinning && !selectedDate && (
                        <>
                          <Dice5 className="w-20 h-20 mx-auto mb-4 text-pink-500" />
                          <p className="text-gray-600 mb-4">
                            Крутите колесо и получите случайную идею для свидания!
                          </p>
                          <Button
                            onClick={handleSpinWheel}
                            className="bg-gradient-to-r from-pink-500 to-purple-500"
                          >
                            Крутить колесо
                          </Button>
                        </>
                      )}

                      {spinning && (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 2, ease: "easeOut" }}
                        >
                          <Dice5 className="w-20 h-20 mx-auto text-pink-500" />
                        </motion.div>
                      )}

                      {!spinning && selectedDate && (
                        <motion.div
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                        >
                          <div className="text-6xl mb-4">{selectedDate.icon}</div>
                          <h3 className="text-2xl font-bold mb-2">{selectedDate.title}</h3>
                          <p className="text-gray-600 mb-6">{selectedDate.description}</p>
                          <div className="flex gap-3">
                            <Button
                              onClick={handleSpinWheel}
                              variant="outline"
                              className="flex-1"
                            >
                              <RotateCcw className="w-4 h-4 mr-2" />
                              Еще раз
                            </Button>
                            <Button
                              onClick={handleSendDateIdea}
                              className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500"
                            >
                              Отправить в чат
                            </Button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Upcoming Events Reminder */}
      {upcomingEvents.length > 0 && (
        <Card className="mb-4 border-2 border-blue-200 bg-blue-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Calendar className="w-6 h-6 text-blue-600" />
              <div className="flex-1">
                <p className="font-semibold text-blue-900">Напоминание о событии</p>
                <p className="text-sm text-blue-700">
                  {upcomingEvents[0].title} • {new Date(upcomingEvents[0].event_date).toLocaleDateString('ru-RU')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Messages */}
      <Card className="flex-1 mb-4 border-none shadow-lg overflow-hidden flex flex-col">
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isOwn = msg.sender_id === userProfile.user_id;
              
              if (msg.type === "ice_breaker") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex justify-center my-4"
                  >
                    <div className="bg-gradient-to-r from-purple-100 to-pink-100 border-2 border-purple-300 px-6 py-4 rounded-2xl max-w-md text-center">
                      <Sparkles className="w-6 h-6 mx-auto mb-2 text-purple-600" />
                      <p className="font-medium text-purple-900">{msg.content}</p>
                    </div>
                  </motion.div>
                );
              }

              if (msg.type === "date_idea") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex justify-center my-4"
                  >
                    <div className="bg-gradient-to-r from-pink-100 to-orange-100 border-2 border-pink-300 px-6 py-4 rounded-2xl max-w-md">
                      <p className="font-medium text-pink-900">{msg.content}</p>
                    </div>
                  </motion.div>
                );
              }

              if (msg.type === "reaction") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.2, 1] }}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <span className="text-5xl">{msg.content}</span>
                  </motion.div>
                );
              }
              
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group`}
                >
                  <div className="flex flex-col">
                    <div
                      className={`max-w-[70%] px-4 py-2 rounded-2xl relative ${
                        isOwn
                          ? 'bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-br-sm'
                          : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                      }`}
                    >
                      <p className="break-words">{msg.content}</p>
                      <p className={`text-xs mt-1 ${isOwn ? 'text-pink-100' : 'text-gray-500'}`}>
                        {new Date(msg.created_date).toLocaleTimeString('ru-RU', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    {/* Save to Passport */}
                    <button
                      onClick={() => handleSaveToPassport(msg)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-gray-500 hover:text-pink-600 mt-1 flex items-center gap-1"
                    >
                      <BookHeart className="w-3 h-3" />
                      Сохранить в паспорт
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </CardContent>
      </Card>

      {/* Reactions Bar */}
      <Card className="mb-4 border-none shadow-lg">
        <CardContent className="p-3">
          <div className="flex items-center justify-around">
            {REACTIONS.map((reaction) => (
              <button
                key={reaction}
                onClick={() => handleReaction(reaction)}
                className="text-3xl hover:scale-125 transition-transform"
              >
                {reaction}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Input */}
      <Card className="border-none shadow-lg">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Напишите сообщение..."
              className="flex-1"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMessageMutation.isPending}
              className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
            >
              <Send className="w-5 h-5" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}