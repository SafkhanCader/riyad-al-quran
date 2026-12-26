"""Starting programmes and articles. All of it can be edited from the admin panel."""

COURSES = [
    dict(title="First Steps with Qaida", subject="quran", age_group="primary", level="Beginner", duration_minutes=30,
         summary="Arabic letters, sounds and joining, taught patiently until children can read their first words.",
         description="Children begin with the shape and sound of each Arabic letter, then learn how letters join and how vowels change them. Lessons are short and lively, with plenty of repetition, so reading the Quran later on feels like a natural next step.",
         outcomes=["Recognise and pronounce every Arabic letter", "Read letters in their joined forms", "Use short and long vowels correctly", "Read simple words from the Quran"]),
    dict(title="Quran Reading for Children", subject="quran", age_group="primary", level="Beginner to improver", duration_minutes=30,
         summary="Regular listening and correction for children who have finished Qaida and are ready to read from the Quran.",
         description="Your child reads aloud in every lesson and is corrected gently as they go. We start with the short surahs of Juz Amma and move forward at a pace that builds confidence and accuracy together.",
         outcomes=["Read from the Quran with growing fluency", "Apply the first rules of tajweed", "Memorise short surahs for salah"]),
    dict(title="Little Muslims: Islamic Studies", subject="islamic-studies", age_group="primary", level="All levels", duration_minutes=45,
         summary="Stories of the prophets, good manners and the pillars of Islam, taught for young minds.",
         description="Children learn who Allah is, what Muslims believe and how we treat others. Each lesson joins a story to something your child can practise at home that week.",
         outcomes=["Know the five pillars and six articles of faith", "Learn from the stories of the prophets", "Practise good manners at home and school"]),
    dict(title="Duas and Salah for Children", subject="duas-salah", age_group="primary", level="All levels", duration_minutes=30,
         summary="How to make wudu, how to pray, and the everyday duas that go with a child's day.",
         description="A practical class. Children learn each step of wudu and salah in order, practise the words they need, and build up a set of duas for eating, sleeping, travelling and more.",
         outcomes=["Make wudu step by step", "Pray with the correct words and movements", "Know the duas for daily routines"]),
    dict(title="Tajweed for Young Readers", subject="tajweed", age_group="secondary", level="Improver", duration_minutes=45,
         summary="The rules of recitation, explained clearly and practised straight away on the page.",
         description="For students who can already read Arabic script and want to recite properly. Each lesson takes one rule, shows where it appears, and puts it to work in recitation.",
         outcomes=["Pronounce letters from their correct points", "Apply the rules of noon and meem", "Use the lengths of madd correctly", "Know where to pause"]),
    dict(title="Hifz Programme", subject="hifz", age_group="secondary", level="Improver to confident", duration_minutes=45,
         summary="A steady plan for memorising the Quran, with new lessons and revision balanced every week.",
         description="Memorising is the easier half; keeping it is the work. Every student has a personal plan that covers the new lesson, recent pages and older revision, so nothing is left behind.",
         outcomes=["Follow a personal memorisation plan", "Recite new pages from memory accurately", "Keep earlier surahs strong through revision"]),
    dict(title="Islamic Studies for Teens", subject="islamic-studies", age_group="secondary", level="All levels", duration_minutes=60,
         summary="Belief, worship, seerah and the real questions young Muslims meet at school.",
         description="A class with room for questions. We cover belief, worship and the life of the Prophet Muhammad, peace be upon him, and talk honestly about identity, friendships and life in Britain.",
         outcomes=["Understand the reasons behind worship", "Know the main events of the seerah", "Discuss faith with confidence and good manners"]),
    dict(title="Arabic Foundations for Teens", subject="arabic", age_group="secondary", level="Beginner", duration_minutes=45,
         summary="Everyday vocabulary and simple grammar, chosen from words that appear often in the Quran.",
         description="Students begin to recognise what they are reciting. We build vocabulary from familiar surahs, add simple grammar, and use both in short reading and writing tasks.",
         outcomes=["Recognise common words in the Quran", "Build simple Arabic sentences", "Understand short surahs word by word"]),
    dict(title="Quran Reading for Adults", subject="quran", age_group="adults", level="Complete beginner", duration_minutes=45,
         summary="Start from the first letter, or pick up where you left off years ago. No experience needed.",
         description="Many adults feel they have left it too late. You have not. We begin wherever you are, keep lessons private or in small groups, and work at a pace that fits around work and family.",
         outcomes=["Read Arabic script from the beginning", "Read from the Quran independently", "Recite Al-Fatihah and short surahs accurately"]),
    dict(title="Tajweed and Recitation", subject="tajweed", age_group="adults", level="Improver to confident", duration_minutes=45,
         summary="Close listening and correction for adults who read already and want to recite with care.",
         description="You recite, the teacher listens, and together you correct what needs attention. Rules are taught as they come up, so everything you learn is used the same day.",
         outcomes=["Correct long-standing mistakes", "Apply tajweed rules while reciting", "Recite at a measured, steady pace"]),
    dict(title="Islamic Studies for Adults", subject="islamic-studies", age_group="adults", level="All levels", duration_minutes=60,
         summary="The essentials of belief, worship and character, with time for your own questions.",
         description="A clear grounding for anyone who wants to understand their faith better, including those who are new to Islam. Lessons cover belief, purification, salah, fasting and good character.",
         outcomes=["Understand the essentials of belief", "Practise worship with confidence", "Ask questions in a respectful setting"]),
    dict(title="Hifz for Adults", subject="hifz", age_group="adults", level="Improver to confident", duration_minutes=45,
         summary="Memorise at a pace that lasts, with a revision plan built around a working week.",
         description="Whether your goal is Juz Amma or something larger, you will have a realistic weekly plan, regular listening, and revision that keeps earlier surahs secure.",
         outcomes=["Set a memorisation goal you can keep", "Memorise with correct tajweed", "Build a lasting revision habit"]),
]

POSTS = [
    dict(title="Preparing your child for a first Quran class", category="For parents", published=True,
         excerpt="A few small things at home can turn first-day nerves into excitement.",
         body="""A first class goes well when a child feels safe, rested and curious. You do not need to teach anything beforehand. These small steps are enough.

## Talk about it simply

Tell your child who they will meet and what will happen: they will say salam, listen, and try a few sounds. Avoid promising that it will be easy. Say instead that everyone makes mistakes when they learn, and that trying is what matters.

## Set up a quiet place

For an online class, choose a table rather than a bed, and put the camera at eye level. Test the sound once before the day. Keep a pencil and paper nearby, and ask brothers and sisters to play in another room.

## Stay close

For younger children, sit within sight. You will hear what they are learning, and they will settle more quickly knowing that you are there.

## Practise little and often

Five minutes after a meal or before bed does more than an hour at the weekend. Listen, praise the effort, and leave corrections for the next lesson.

The Prophet, peace be upon him, taught that the best people are those who learn the Quran and teach it (Sahih al-Bukhari 5027). Your part at home counts too."""),
    dict(title="What is tajweed, and why does it matter?", category="Quran", published=True,
         excerpt="Tajweed is not about a beautiful voice. It is about giving each letter its due.",
         body="""The word tajweed comes from an Arabic root that means to make something good or excellent. In recitation, it means giving every letter its proper sound and its proper length.

## Why it matters

Arabic has letters that sound close together to an untrained ear. Changing one can change a word. Tajweed protects the words of the Quran as they are recited from one generation to the next.

## What you learn

- **Where each letter is formed**, in the throat, tongue, lips or nose
- **How letters affect each other**, such as when a noon is hidden or merged
- **How long to hold a sound**, known as madd
- **Where to pause** without breaking the meaning

## Do you need it as a beginner?

You will pick up the first rules naturally while learning to read. There is no need to memorise a list of names before you start. A teacher who listens to you will correct one thing at a time.

## If you find it hard

There is comfort in a well-known hadith: the one who finds recitation difficult, and keeps trying, has two rewards (Sahih Muslim 798). Slow, careful reading is a good place to be."""),
    dict(title="A weekly Quran routine for busy adults", category="Learning", published=True,
         excerpt="You do not need a free evening. You need a small plan that survives a bad week.",
         body="""Most adults who stop learning do not stop because it is too hard. They stop because the plan was too big. Here is a smaller one.

## Tie it to a prayer

Choose one prayer that you usually pray at home and read for ten minutes afterwards. The prayer becomes the reminder, so you do not need another one.

## Give each day a job

- **Class day:** learn the new lesson
- **Next two days:** repeat only that lesson
- **Midweek:** go back over last week
- **Weekend:** read something you already know well, for enjoyment

## Plan for the bad week

Decide now what the smallest version looks like. Three lines is enough. A small habit that continues is worth more than a large one that ends.

## Keep a simple record

Write the date and the line you reached inside the cover of your notebook. After a month, look back at the first entry.

The most beloved deeds to Allah are those done regularly, even if they are small (Sahih al-Bukhari 6464)."""),
]

TEACHER_BIO = (
    "Badiudeen Abdul Samed leads Riyad al-Quran and teaches its Quran and Islamic studies classes.\n\n"
    "He works with children, teenagers and adults, one to one and in groups. Every student starts at their own "
    "level, reads aloud in each class, and leaves knowing exactly what to practise next."
)
