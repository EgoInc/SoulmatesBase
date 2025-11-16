import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, MapPin, Home, Calendar, Heart, Clock, DollarSign, Users, RefreshCw, Save } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function DateIdeas() {
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            setCouple(couples[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', couple?.id],
    queryFn: async () => {
      return await base44.entities.CoupleGoal.filter({ couple_id: couple.id });
    },
    enabled: !!couple?.id
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events', couple?.id],
    queryFn: async () => {
      return await base44.entities.Event.filter({ organizer_id: couple.id });
    },
    enabled: !!couple?.id
  });

  const generateSuggestions = async () => {
    if (!couple) return;
    
    setLoading(true);
    try {
      // Подготовка контекста для AI
      const daysTogeter = couple.relationship_start 
        ? Math.floor((new Date() - new Date(couple.relationship_start)) / (1000 * 60 * 60 * 24))
        : 0;
      
      const recentEvents = events
        .filter(e => e.status === "completed")
        .slice(0, 5)
        .map(e => ({ title: e.title, type: e.type }));
      
      const activeGoals = goals
        .filter(g => g.status === "active")
        .map(g => ({ title: g.title, category: g.category }));

      const prompt = `You are a relationship expert AI helping couples plan memorable activities.

Couple Information:
- Name: ${couple.couple_name}
- Days together: ${daysTogeter}
- Shared interests: ${couple.interests?.join(", ") || "Not specified"}
- Recent activities: ${recentEvents.length > 0 ? recentEvents.map(e => e.title).join(", ") : "None"}
- Current goals: ${activeGoals.length > 0 ? activeGoals.map(g => g.title).join(", ") : "None"}
- Story: ${couple.how_we_met || "Not specified"}

Generate 8 personalized date ideas and couple activities that:
1. Match their shared interests
2. Include both at-home and out-of-home activities
3. Vary in effort, cost, and time commitment
4. Are creative and romantic
5. Help strengthen their bond
6. Consider their relationship stage (${daysTogeter} days together)

For each activity, provide:
- A creative, engaging title
- Detailed description (2-3 sentences)
- Type: "at_home" or "out_of_home"
- Duration in minutes
- Effort level: "low", "medium", or "high"
- Cost level: "free", "budget", "moderate", or "splurge"
- Best time: "morning", "afternoon", "evening", or "night"
- Tags that match the activity (e.g., "romantic", "adventurous", "relaxing", "creative")

Make the suggestions personal, thoughtful, and aligned with their interests. Be creative and inspiring!`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  type: { type: "string", enum: ["at_home", "out_of_home"] },
                  duration: { type: "number" },
                  effort: { type: "string", enum: ["low", "medium", "high"] },
                  cost: { type: "string", enum: ["free", "budget", "moderate", "splurge"] },
                  best_time: { type: "string", enum: ["morning", "afternoon", "evening", "night"] },
                  tags: { type: "array", items: { type: "string" } }
                }
              }
            }
          }
        }
      });

      setSuggestions(response.suggestions || []);
    } catch (error) {
      console.error("Error generating suggestions:", error);
      alert("Ошибка при генерации предложений. Попробуйте снова.");
    } finally {
      setLoading(false);
    }
  };

  const saveAsEvent = async (suggestion) => {
    try {
      await base44.entities.Event.create({
        title: suggestion.title,
        description: suggestion.description,
        event_date: new Date().toISOString(),
        type: "date",
        organizer_id: couple.id,
        organizer_type: "couple",
        status: "planned",
        participants: [{ id: couple.id, type: "couple" }]
      });
      
      alert("✅ Добавлено в события!");
    } catch (error) {
      console.error("Error saving event:", error);
    }
  };

  const getTypeIcon = (type) => {
    return type === "at_home" ? <Home className="w-4 h-4" /> : <MapPin className="w-4 h-4" />;
  };

  const getTypeLabel = (type) => {
    return type === "at_home" ? "Дома" : "На улице";
  };

  const getEffortColor = (effort) => {
    const colors = {
      low: "bg-green-100 text-green-700",
      medium: "bg-yellow-100 text-yellow-700",
      high: "bg-orange-100 text-orange-700"
    };
    return colors[effort] || colors.low;
  };

  const getCostIcon = (cost) => {
    const icons = {
      free: "💚",
      budget: "💰",
      moderate: "💰💰",
      splurge: "💰💰💰"
    };
    return icons[cost] || icons.free;
  };

  const filteredSuggestions = suggestions.filter(s => {
    if (activeTab === "all") return true;
    if (activeTab === "at_home") return s.type === "at_home";
    if (activeTab === "out_of_home") return s.type === "out_of_home";
    return true;
  });

  if (!couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center max-w-md border-none shadow-xl">
          <Heart className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Только для пар</h2>
          <p className="text-gray-600">
            Эта функция доступна только парам
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-purple-500" />
            Идеи для свиданий
          </h1>
          <p className="text-gray-600 mt-1">
            Персонализированные предложения на основе AI для вашей пары
          </p>
        </div>
        
        <Button
          onClick={generateSuggestions}
          disabled={loading}
          className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Генерация...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              {suggestions.length > 0 ? "Обновить идеи" : "Получить идеи"}
            </>
          )}
        </Button>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-none shadow-lg bg-gradient-to-br from-pink-50 to-pink-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
              <div>
                <p className="text-sm text-gray-600">Ваши интересы</p>
                <p className="font-semibold text-gray-900">
                  {couple.interests?.length || 0} общих
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg bg-gradient-to-br from-purple-50 to-purple-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Calendar className="w-8 h-8 text-purple-500" />
              <div>
                <p className="text-sm text-gray-600">Прошлые события</p>
                <p className="font-semibold text-gray-900">
                  {events.filter(e => e.status === "completed").length} завершено
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg bg-gradient-to-br from-orange-50 to-orange-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-orange-500" />
              <div>
                <p className="text-sm text-gray-600">Активные цели</p>
                <p className="font-semibold text-gray-900">
                  {goals.filter(g => g.status === "active").length} целей
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 ? (
        <div className="space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="all">Все ({suggestions.length})</TabsTrigger>
              <TabsTrigger value="at_home">
                Дома ({suggestions.filter(s => s.type === "at_home").length})
              </TabsTrigger>
              <TabsTrigger value="out_of_home">
                На улице ({suggestions.filter(s => s.type === "out_of_home").length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="space-y-4 mt-6">
              <div className="grid md:grid-cols-2 gap-6">
                <AnimatePresence mode="wait">
                  {filteredSuggestions.map((suggestion, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="border-none shadow-xl hover:shadow-2xl transition-all h-full">
                        <CardHeader className="pb-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-xl mb-2">{suggestion.title}</CardTitle>
                              <div className="flex flex-wrap gap-2 mb-3">
                                <Badge variant="secondary" className="bg-purple-100 text-purple-700">
                                  {getTypeIcon(suggestion.type)}
                                  <span className="ml-1">{getTypeLabel(suggestion.type)}</span>
                                </Badge>
                                <Badge variant="secondary" className={getEffortColor(suggestion.effort)}>
                                  {suggestion.effort === "low" ? "Легко" : suggestion.effort === "medium" ? "Средне" : "Сложно"}
                                </Badge>
                                <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                                  {getCostIcon(suggestion.cost)}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-4">
                          <p className="text-gray-700">{suggestion.description}</p>

                          <div className="grid grid-cols-2 gap-3 text-sm">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Clock className="w-4 h-4" />
                              <span>{suggestion.duration} мин</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <Calendar className="w-4 h-4" />
                              <span className="capitalize">{suggestion.best_time === "morning" ? "Утро" : suggestion.best_time === "afternoon" ? "День" : suggestion.best_time === "evening" ? "Вечер" : "Ночь"}</span>
                            </div>
                          </div>

                          {suggestion.tags && suggestion.tags.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {suggestion.tags.map((tag, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}

                          <Button
                            onClick={() => saveAsEvent(suggestion)}
                            className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                          >
                            <Save className="w-4 h-4 mr-2" />
                            Добавить в события
                          </Button>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        <Card className="border-none shadow-xl p-12 text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-purple-400 to-pink-400 rounded-full flex items-center justify-center">
              <Sparkles className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-bold mb-3">Откройте магию AI</h2>
            <p className="text-gray-600 max-w-md mx-auto mb-6">
              Наш умный AI проанализирует ваши интересы, прошлые активности и цели, 
              чтобы предложить идеальные свидания специально для вас двоих.
            </p>
            <div className="grid md:grid-cols-2 gap-4 max-w-2xl mx-auto mb-8">
              <div className="bg-pink-50 rounded-xl p-4">
                <Home className="w-8 h-8 text-pink-500 mx-auto mb-2" />
                <h3 className="font-semibold mb-1">Уютные дома</h3>
                <p className="text-sm text-gray-600">Романтические идеи для домашних свиданий</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4">
                <MapPin className="w-8 h-8 text-purple-500 mx-auto mb-2" />
                <h3 className="font-semibold mb-1">Приключения снаружи</h3>
                <p className="text-sm text-gray-600">Незабываемые активности на свежем воздухе</p>
              </div>
            </div>
            <Button
              onClick={generateSuggestions}
              disabled={loading}
              size="lg"
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              <Sparkles className="w-5 h-5 mr-2" />
              Получить персональные идеи
            </Button>
          </motion.div>
        </Card>
      )}
    </div>
  );
}