import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Heart, Search, Users, X, Sparkles, Target, Calendar, MapPin, TrendingUp, Filter, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const INTEREST_OPTIONS = [
  "Путешествия", "Спорт", "Кино", "Музыка", "Книги", "Кулинария",
  "Фотография", "Танцы", "Йога", "Искусство", "Технологии", "Мода"
];

const GOAL_CATEGORIES = [
  { value: "travel", label: "Путешествия", icon: "✈️" },
  { value: "savings", label: "Накопления", icon: "💰" },
  { value: "home", label: "Дом", icon: "🏠" },
  { value: "career", label: "Карьера", icon: "💼" },
  { value: "fitness", label: "Фитнес", icon: "💪" },
  { value: "learning", label: "Обучение", icon: "📚" }
];

const CAREER_FIELDS = [
  "IT", "Медицина", "Образование", "Бизнес", "Искусство",
  "Маркетинг", "Финансы", "Наука", "Инженерия", "Дизайн"
];

const RELATIONSHIP_STAGES = [
  { value: "new", label: "Новые отношения (до 6 мес)", icon: "🌱" },
  { value: "developing", label: "Развиваются (6 мес - 2 года)", icon: "🌿" },
  { value: "stable", label: "Стабильные (2-5 лет)", icon: "🌳" },
  { value: "long_term", label: "Долгосрочные (5+ лет)", icon: "🌲" }
];

export default function CoupleSearch() {
  const queryClient = useQueryClient();
  
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCouple, setSelectedCouple] = useState(null);
  
  const [filters, setFilters] = useState({
    interests: [],
    goals: [],
    careerFields: [],
    relationshipStage: "",
    location: "",
    minLovePoints: 0
  });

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

  const { data: searchResults = [], isLoading: searchLoading } = useQuery({
    queryKey: ['coupleSearch', filters, couple?.id],
    queryFn: async () => {
      if (!couple) return [];
      
      const allCouples = await base44.entities.Couple.filter({ 
        status: "active",
        visible_in_search: true 
      });
      
      // Get all shared goals to filter by goal categories
      const allGoals = await base44.entities.SharedGoal.list();
      
      // Filter out current couple
      let filteredCouples = allCouples.filter(c => c.id !== couple.id);
      
      // Apply filters
      if (filters.interests.length > 0) {
        filteredCouples = filteredCouples.filter(c => 
          c.interests && filters.interests.some(interest => c.interests.includes(interest))
        );
      }
      
      if (filters.goals.length > 0) {
        filteredCouples = filteredCouples.filter(c => {
          const coupleGoals = allGoals.filter(g => g.couple_id === c.id);
          return coupleGoals.some(goal => 
            filters.goals.includes(goal.category)
          );
        });
      }
      
      if (filters.location) {
        filteredCouples = filteredCouples.filter(c => 
          c.location && c.location.toLowerCase().includes(filters.location.toLowerCase())
        );
      }
      
      if (filters.minLovePoints > 0) {
        filteredCouples = filteredCouples.filter(c => 
          (c.love_points || 0) >= filters.minLovePoints
        );
      }
      
      if (filters.relationshipStage) {
        filteredCouples = filteredCouples.filter(c => {
          if (!c.relationship_start) return false;
          
          const monthsTogether = Math.floor(
            (new Date() - new Date(c.relationship_start)) / (1000 * 60 * 60 * 24 * 30)
          );
          
          switch (filters.relationshipStage) {
            case "new": return monthsTogether < 6;
            case "developing": return monthsTogether >= 6 && monthsTogether < 24;
            case "stable": return monthsTogether >= 24 && monthsTogether < 60;
            case "long_term": return monthsTogether >= 60;
            default: return true;
          }
        });
      }
      
      // Load user profiles for career fields filter
      if (filters.careerFields.length > 0) {
        const filteredWithCareer = [];
        for (const c of filteredCouples) {
          const user1Profiles = await base44.entities.UserProfile.filter({ user_id: c.user1_id });
          const user2Profiles = await base44.entities.UserProfile.filter({ user_id: c.user2_id });
          
          const hasMatchingCareer = 
            (user1Profiles[0]?.career_field && filters.careerFields.includes(user1Profiles[0].career_field)) ||
            (user2Profiles[0]?.career_field && filters.careerFields.includes(user2Profiles[0].career_field));
          
          if (hasMatchingCareer) {
            filteredWithCareer.push(c);
          }
        }
        filteredCouples = filteredWithCareer;
      }
      
      return filteredCouples.slice(0, 20);
    },
    enabled: !!couple
  });

  const { data: existingMatches = [] } = useQuery({
    queryKey: ['coupleMatches', couple?.id],
    queryFn: async () => {
      const matches1 = await base44.entities.Match.filter({
        user1_id: couple.id,
        matched: true
      });
      
      const matches2 = await base44.entities.Match.filter({
        user2_id: couple.id,
        matched: true
      });
      
      return [...matches1, ...matches2];
    },
    enabled: !!couple
  });

  const sendLikeMutation = useMutation({
    mutationFn: async (targetCoupleId) => {
      // Check if match already exists
      const existingMatch1 = await base44.entities.Match.filter({
        user1_id: couple.id,
        user2_id: targetCoupleId
      });
      
      const existingMatch2 = await base44.entities.Match.filter({
        user1_id: targetCoupleId,
        user2_id: couple.id
      });
      
      const existingMatch = [...existingMatch1, ...existingMatch2][0];
      
      if (existingMatch) {
        // Update existing match
        if (existingMatch.user1_id === couple.id) {
          await base44.entities.Match.update(existingMatch.id, {
            user1_liked: true,
            matched: existingMatch.user2_liked,
            matched_at: existingMatch.user2_liked ? new Date().toISOString() : null
          });
        } else {
          await base44.entities.Match.update(existingMatch.id, {
            user2_liked: true,
            matched: existingMatch.user1_liked,
            matched_at: existingMatch.user1_liked ? new Date().toISOString() : null
          });
        }
        
        return { matched: existingMatch.user1_liked || existingMatch.user2_liked, matchId: existingMatch.id };
      } else {
        // Create new match
        const newMatch = await base44.entities.Match.create({
          user1_id: couple.id,
          user2_id: targetCoupleId,
          user1_liked: true,
          user2_liked: false,
          matched: false
        });
        
        return { matched: false, matchId: newMatch.id };
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['coupleMatches']);
      queryClient.invalidateQueries(['coupleSearch']);
      
      if (data.matched) {
        setSelectedCouple(searchResults.find(c => c.id === data.matchId));
      }
    }
  });

  const toggleFilter = (category, value) => {
    setFilters(prev => ({
      ...prev,
      [category]: prev[category].includes(value)
        ? prev[category].filter(v => v !== value)
        : [...prev[category], value]
    }));
  };

  const clearFilters = () => {
    setFilters({
      interests: [],
      goals: [],
      careerFields: [],
      relationshipStage: "",
      location: "",
      minLovePoints: 0
    });
  };

  const isMatched = (coupleId) => {
    return existingMatches.some(m => 
      m.user1_id === coupleId || m.user2_id === coupleId
    );
  };

  const hasActiveFilters = () => {
    return filters.interests.length > 0 ||
           filters.goals.length > 0 ||
           filters.careerFields.length > 0 ||
           filters.relationshipStage ||
           filters.location ||
           filters.minLovePoints > 0;
  };

  if (!couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center max-w-md border-none shadow-xl">
          <Users className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Только для пар</h2>
          <p className="text-gray-600">
            Поиск других пар доступен только для зарегистрированных пар
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Search className="w-8 h-8 text-purple-500" />
            Поиск пар
          </h1>
          <p className="text-gray-600 mt-1">
            Найдите пары со схожими интересами и целями
          </p>
        </div>
        
        <Dialog open={showFilters} onOpenChange={setShowFilters}>
          <DialogTrigger asChild>
            <Button variant="outline" className="relative">
              <Filter className="w-4 h-4 mr-2" />
              Фильтры
              {hasActiveFilters() && (
                <Badge className="absolute -top-2 -right-2 bg-pink-500 text-white text-xs w-5 h-5 p-0 flex items-center justify-center rounded-full">
                  {filters.interests.length + filters.goals.length + filters.careerFields.length}
                </Badge>
              )}
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>Параметры поиска</span>
                {hasActiveFilters() && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                  >
                    Очистить все
                  </Button>
                )}
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Interests */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  Общие интересы
                </Label>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((interest) => (
                    <Badge
                      key={interest}
                      onClick={() => toggleFilter('interests', interest)}
                      className={`cursor-pointer transition-all ${
                        filters.interests.includes(interest)
                          ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {interest}
                      {filters.interests.includes(interest) && (
                        <Check className="w-3 h-3 ml-1" />
                      )}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Goals */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <Target className="w-4 h-4 text-green-500" />
                  Совместные цели
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {GOAL_CATEGORIES.map((goal) => (
                    <button
                      key={goal.value}
                      onClick={() => toggleFilter('goals', goal.value)}
                      className={`p-3 rounded-lg text-center transition-all ${
                        filters.goals.includes(goal.value)
                          ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg"
                          : "bg-gray-100 hover:bg-gray-200"
                      }`}
                    >
                      <div className="text-2xl mb-1">{goal.icon}</div>
                      <p className="text-xs font-medium">{goal.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Career Fields */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-500" />
                  Сфера деятельности
                </Label>
                <div className="flex flex-wrap gap-2">
                  {CAREER_FIELDS.map((field) => (
                    <Badge
                      key={field}
                      onClick={() => toggleFilter('careerFields', field)}
                      className={`cursor-pointer transition-all ${
                        filters.careerFields.includes(field)
                          ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {field}
                      {filters.careerFields.includes(field) && (
                        <Check className="w-3 h-3 ml-1" />
                      )}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Relationship Stage - УНИКАЛЬНЫЙ ПАРАМЕТР */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-orange-500" />
                  Стадия отношений
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  {RELATIONSHIP_STAGES.map((stage) => (
                    <button
                      key={stage.value}
                      onClick={() => setFilters(prev => ({
                        ...prev,
                        relationshipStage: prev.relationshipStage === stage.value ? "" : stage.value
                      }))}
                      className={`p-4 rounded-xl text-left transition-all ${
                        filters.relationshipStage === stage.value
                          ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg"
                          : "bg-gray-100 hover:bg-gray-200"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl">{stage.icon}</span>
                        <p className="font-semibold text-sm">{stage.label.split('(')[0]}</p>
                      </div>
                      <p className="text-xs opacity-80">
                        {stage.label.includes('(') ? `(${stage.label.split('(')[1]}` : ''}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Location */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-red-500" />
                  Город
                </Label>
                <Input
                  value={filters.location}
                  onChange={(e) => setFilters(prev => ({ ...prev, location: e.target.value }))}
                  placeholder="Например: Москва"
                />
              </div>

              {/* Love Points */}
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <Heart className="w-4 h-4 text-pink-500" />
                  Минимум очков любви
                </Label>
                <Select 
                  value={filters.minLovePoints.toString()} 
                  onValueChange={(value) => setFilters(prev => ({ ...prev, minLovePoints: parseInt(value) }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Без фильтра</SelectItem>
                    <SelectItem value="500">500+ очков</SelectItem>
                    <SelectItem value="1000">1000+ очков</SelectItem>
                    <SelectItem value="2000">2000+ очков</SelectItem>
                    <SelectItem value="5000">5000+ очков</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={() => setShowFilters(false)}
                className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500"
              >
                Применить фильтры
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters() && (
        <Card className="border-2 border-purple-200 bg-purple-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-purple-900">Активные фильтры:</span>
              {filters.interests.map(interest => (
                <Badge key={interest} className="bg-purple-100 text-purple-700">
                  {interest}
                  <button onClick={() => toggleFilter('interests', interest)} className="ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
              {filters.goals.map(goal => (
                <Badge key={goal} className="bg-green-100 text-green-700">
                  {GOAL_CATEGORIES.find(g => g.value === goal)?.label}
                  <button onClick={() => toggleFilter('goals', goal)} className="ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
              {filters.relationshipStage && (
                <Badge className="bg-orange-100 text-orange-700">
                  {RELATIONSHIP_STAGES.find(s => s.value === filters.relationshipStage)?.icon}{' '}
                  {RELATIONSHIP_STAGES.find(s => s.value === filters.relationshipStage)?.label.split('(')[0]}
                  <button onClick={() => setFilters(prev => ({ ...prev, relationshipStage: "" }))} className="ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {searchLoading ? (
        <div className="text-center py-12">
          <Heart className="w-16 h-16 mx-auto mb-4 text-pink-500 animate-pulse" />
          <p className="text-gray-600">Ищем подходящие пары...</p>
        </div>
      ) : searchResults.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {searchResults.map((searchedCouple, index) => {
              const matched = isMatched(searchedCouple.id);
              
              return (
                <motion.div
                  key={searchedCouple.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="border-none shadow-lg hover:shadow-xl transition-all overflow-hidden">
                    {searchedCouple.couple_photo && (
                      <div className="aspect-video relative">
                        <img
                          src={searchedCouple.couple_photo}
                          alt={searchedCouple.couple_name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 right-3">
                          {searchedCouple.love_points && searchedCouple.love_points > 0 && (
                            <Badge className="bg-yellow-400 text-yellow-900">
                              ⭐ {searchedCouple.love_points}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <CardContent className="p-6">
                      <h3 className="text-xl font-bold mb-2">{searchedCouple.couple_name}</h3>
                      
                      {searchedCouple.couple_bio && (
                        <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                          {searchedCouple.couple_bio}
                        </p>
                      )}
                      
                      {searchedCouple.relationship_start && (
                        <p className="text-xs text-gray-500 mb-3">
                          💕 Вместе {Math.floor((new Date() - new Date(searchedCouple.relationship_start)) / (1000 * 60 * 60 * 24))} дней
                        </p>
                      )}
                      
                      {searchedCouple.interests && searchedCouple.interests.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-4">
                          {searchedCouple.interests.slice(0, 3).map((interest, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs bg-pink-100 text-pink-700">
                              {interest}
                            </Badge>
                          ))}
                          {searchedCouple.interests.length > 3 && (
                            <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
                              +{searchedCouple.interests.length - 3}
                            </Badge>
                          )}
                        </div>
                      )}
                      
                      <Button
                        onClick={() => sendLikeMutation.mutate(searchedCouple.id)}
                        disabled={matched || sendLikeMutation.isPending}
                        className={`w-full ${
                          matched
                            ? "bg-green-500 hover:bg-green-600"
                            : "bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                        }`}
                      >
                        {matched ? (
                          <><Check className="w-4 h-4 mr-2" />Уже в друзьях</>
                        ) : (
                          <><Heart className="w-4 h-4 mr-2" />Добавить в друзья</>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        <Card className="border-none shadow-xl p-12 text-center">
          <Search className="w-16 h-16 mx-auto mb-4 text-gray-400" />
          <h2 className="text-2xl font-bold mb-2">Пары не найдены</h2>
          <p className="text-gray-600 mb-4">
            Попробуйте изменить параметры поиска
          </p>
          <Button onClick={() => setShowFilters(true)} variant="outline">
            Изменить фильтры
          </Button>
        </Card>
      )}

      {/* Match Success Dialog */}
      <Dialog open={!!selectedCouple} onOpenChange={(open) => !open && setSelectedCouple(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl">
              🎉 Взаимный матч!
            </DialogTitle>
          </DialogHeader>
          
          {selectedCouple && (
            <div className="text-center space-y-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", duration: 0.5 }}
              >
                <Heart className="w-20 h-20 mx-auto text-pink-500 fill-pink-500" />
              </motion.div>
              
              <div>
                <h3 className="text-xl font-bold mb-2">{selectedCouple.couple_name}</h3>
                <p className="text-gray-600">
                  Теперь вы можете общаться в разделе "Матчи"!
                </p>
              </div>
              
              <div className="flex gap-3">
                <Button
                  onClick={() => setSelectedCouple(null)}
                  variant="outline"
                  className="flex-1"
                >
                  Продолжить поиск
                </Button>
                <Button
                  onClick={() => window.location.href = createPageUrl("Matches")}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500"
                >
                  К матчам
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}