--
-- PostgreSQL database dump
--

\restrict woKPsBM5n7AvrhtlGSMtvmyB722aUMA9pV8PoOGO5jdANd4oc8IwNRuKH4AeCOQ

-- Dumped from database version 16.10
-- Dumped by pg_dump version 16.10

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_users (
    id integer NOT NULL,
    username text NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admin_users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admin_users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admin_users_id_seq OWNED BY public.admin_users.id;


--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id integer NOT NULL,
    title text NOT NULL,
    item_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: campaigns_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.campaigns_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: campaigns_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.campaigns_id_seq OWNED BY public.campaigns.id;


--
-- Name: cash_collection_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_collection_codes (
    id integer NOT NULL,
    courier_id integer NOT NULL,
    code text NOT NULL,
    amount real NOT NULL,
    payment_type text DEFAULT 'cash'::text NOT NULL,
    note text,
    expires_at timestamp without time zone NOT NULL,
    used_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: cash_collection_codes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_collection_codes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cash_collection_codes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cash_collection_codes_id_seq OWNED BY public.cash_collection_codes.id;


--
-- Name: cash_collections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_collections (
    id integer NOT NULL,
    courier_id integer NOT NULL,
    amount real NOT NULL,
    note text,
    collected_at timestamp without time zone DEFAULT now() NOT NULL,
    payment_type text DEFAULT 'cash'::text NOT NULL
);


--
-- Name: cash_collections_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_collections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cash_collections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cash_collections_id_seq OWNED BY public.cash_collections.id;


--
-- Name: courier_notification_reads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courier_notification_reads (
    id integer NOT NULL,
    notification_id integer NOT NULL,
    courier_id integer NOT NULL,
    read_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: courier_notification_reads_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courier_notification_reads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courier_notification_reads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courier_notification_reads_id_seq OWNED BY public.courier_notification_reads.id;


--
-- Name: courier_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courier_notifications (
    id integer NOT NULL,
    restaurant_id integer NOT NULL,
    courier_id integer,
    message text NOT NULL,
    sent_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: courier_notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courier_notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courier_notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courier_notifications_id_seq OWNED BY public.courier_notifications.id;


--
-- Name: courier_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courier_ratings (
    id integer NOT NULL,
    courier_id integer NOT NULL,
    rating integer NOT NULL,
    order_id integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: courier_ratings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courier_ratings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courier_ratings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courier_ratings_id_seq OWNED BY public.courier_ratings.id;


--
-- Name: couriers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.couriers (
    id integer NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    phone text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: couriers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.couriers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: couriers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.couriers_id_seq OWNED BY public.couriers.id;


--
-- Name: menu_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menu_items (
    id integer NOT NULL,
    restaurant_id integer NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    price real NOT NULL,
    image_url text,
    category text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    available boolean DEFAULT true NOT NULL,
    discount_price real,
    campaign_label text,
    cost real
);


--
-- Name: menu_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.menu_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: menu_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.menu_items_id_seq OWNED BY public.menu_items.id;


--
-- Name: order_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_messages (
    id integer NOT NULL,
    order_id integer NOT NULL,
    sender text NOT NULL,
    text text NOT NULL,
    read_by_restaurant boolean DEFAULT false NOT NULL,
    read_by_customer boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: order_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_messages_id_seq OWNED BY public.order_messages.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    phone_number text NOT NULL,
    restaurant_id integer NOT NULL,
    items jsonb NOT NULL,
    note text,
    payment_method text NOT NULL,
    total_price real NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    delivery_address text DEFAULT ''::text NOT NULL,
    rejection_reason text,
    courier_id integer,
    daily_number integer,
    admin_updated boolean DEFAULT false NOT NULL,
    courier_rejection_reason text,
    courier_rejected_at timestamp without time zone,
    pending_courier_rejection boolean DEFAULT false NOT NULL,
    messaging_closed boolean DEFAULT false NOT NULL,
    estimated_delivery_minutes integer,
    price_edited boolean DEFAULT false NOT NULL,
    auto_approved boolean DEFAULT false NOT NULL,
    accepted_at timestamp without time zone,
    departed_at timestamp without time zone,
    delivered_at timestamp without time zone,
    monthly_number integer,
    discount_percent integer
);


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: personnel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personnel (
    id integer NOT NULL,
    restaurant_id integer NOT NULL,
    name text NOT NULL,
    surname text NOT NULL,
    daily_wage real DEFAULT 0 NOT NULL,
    off_days jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: personnel_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.personnel_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: personnel_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.personnel_id_seq OWNED BY public.personnel.id;


--
-- Name: phone_verifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.phone_verifications (
    id integer NOT NULL,
    phone text NOT NULL,
    code text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: phone_verifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.phone_verifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: phone_verifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.phone_verifications_id_seq OWNED BY public.phone_verifications.id;


--
-- Name: push_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_tokens (
    id integer NOT NULL,
    token text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: push_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.push_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: push_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.push_tokens_id_seq OWNED BY public.push_tokens.id;


--
-- Name: ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ratings (
    id integer NOT NULL,
    rating integer NOT NULL,
    order_id integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: ratings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ratings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ratings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ratings_id_seq OWNED BY public.ratings.id;


--
-- Name: restaurants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.restaurants (
    id integer NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    image_url text,
    rating real DEFAULT 4.5 NOT NULL,
    delivery_time text DEFAULT '30-45 dk'::text NOT NULL,
    min_order real DEFAULT 50 NOT NULL,
    category text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    is_open boolean DEFAULT true NOT NULL,
    closed_until timestamp without time zone,
    collection_pin text,
    cost_table_pin text,
    scheduler_override boolean DEFAULT false NOT NULL,
    marquee_text text DEFAULT '📱 WhatsApp üzerinden bize sipariş verin!'::text NOT NULL,
    busy_until timestamp without time zone,
    auto_approve boolean DEFAULT false NOT NULL,
    messaging_enabled boolean DEFAULT true NOT NULL
);


--
-- Name: restaurants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.restaurants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: restaurants_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.restaurants_id_seq OWNED BY public.restaurants.id;


--
-- Name: social_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.social_links (
    id integer NOT NULL,
    platform text NOT NULL,
    url text NOT NULL,
    label text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: social_links_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.social_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: social_links_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.social_links_id_seq OWNED BY public.social_links.id;


--
-- Name: working_hours; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.working_hours (
    id integer NOT NULL,
    day_of_week integer NOT NULL,
    is_open boolean DEFAULT true NOT NULL,
    open_time text DEFAULT '10:00'::text NOT NULL,
    close_time text DEFAULT '22:00'::text NOT NULL
);


--
-- Name: working_hours_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.working_hours_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: working_hours_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.working_hours_id_seq OWNED BY public.working_hours.id;


--
-- Name: admin_users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users ALTER COLUMN id SET DEFAULT nextval('public.admin_users_id_seq'::regclass);


--
-- Name: campaigns id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns ALTER COLUMN id SET DEFAULT nextval('public.campaigns_id_seq'::regclass);


--
-- Name: cash_collection_codes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collection_codes ALTER COLUMN id SET DEFAULT nextval('public.cash_collection_codes_id_seq'::regclass);


--
-- Name: cash_collections id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collections ALTER COLUMN id SET DEFAULT nextval('public.cash_collections_id_seq'::regclass);


--
-- Name: courier_notification_reads id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notification_reads ALTER COLUMN id SET DEFAULT nextval('public.courier_notification_reads_id_seq'::regclass);


--
-- Name: courier_notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notifications ALTER COLUMN id SET DEFAULT nextval('public.courier_notifications_id_seq'::regclass);


--
-- Name: courier_ratings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_ratings ALTER COLUMN id SET DEFAULT nextval('public.courier_ratings_id_seq'::regclass);


--
-- Name: couriers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couriers ALTER COLUMN id SET DEFAULT nextval('public.couriers_id_seq'::regclass);


--
-- Name: menu_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_items ALTER COLUMN id SET DEFAULT nextval('public.menu_items_id_seq'::regclass);


--
-- Name: order_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_messages ALTER COLUMN id SET DEFAULT nextval('public.order_messages_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: personnel id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personnel ALTER COLUMN id SET DEFAULT nextval('public.personnel_id_seq'::regclass);


--
-- Name: phone_verifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.phone_verifications ALTER COLUMN id SET DEFAULT nextval('public.phone_verifications_id_seq'::regclass);


--
-- Name: push_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_tokens ALTER COLUMN id SET DEFAULT nextval('public.push_tokens_id_seq'::regclass);


--
-- Name: ratings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ratings ALTER COLUMN id SET DEFAULT nextval('public.ratings_id_seq'::regclass);


--
-- Name: restaurants id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restaurants ALTER COLUMN id SET DEFAULT nextval('public.restaurants_id_seq'::regclass);


--
-- Name: social_links id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_links ALTER COLUMN id SET DEFAULT nextval('public.social_links_id_seq'::regclass);


--
-- Name: working_hours id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_hours ALTER COLUMN id SET DEFAULT nextval('public.working_hours_id_seq'::regclass);


--
-- Data for Name: admin_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_users (id, username, password_hash, created_at) FROM stdin;
1	admin	$2b$10$3lWwTA9v8N4A8tSOsrysbOjSk0.XF5RKSEeXCLJ6kNF9sOtKCFzBy	2026-03-21 02:43:06.417948
\.


--
-- Data for Name: campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.campaigns (id, title, item_ids, is_active, created_at) FROM stdin;
2	KAÇMAZ FIRSAT	[{"id": 14, "type": "menu", "campaignPrice": 180}]	f	2026-03-21 07:54:37.541109
3	GEL AL ÜRÜNLERDE KAÇMAZ KAMPANYA	[{"name": "TAVUK DÖNER", "type": "custom", "price": 110, "category": "Özel Ürürn", "imageUrl": "/objects/uploads/623ff6d5-7eb3-4cd7-8d6f-02125b5f5ac8"}]	f	2026-03-21 08:05:26.158522
4	5 TAVUK DÜRÜM ALANA 1 LT KOLA BİZDEN	[{"name": "KAÇMAZ KAÇAMAZ", "type": "custom", "price": 550, "category": "Özel"}]	f	2026-03-21 08:07:58.495779
5	5 TAVUK DÜRÜM ALANA 1 LT KOLA BİZDEN	[{"name": "KAÇMAZ KAÇAMAZ", "type": "custom", "price": 550, "category": "Özel"}]	f	2026-03-21 08:13:32.94582
6	5 TAVUK DÜRÜM ALANA 1 LT KOLA BİZDEN	[{"name": "KAÇMAZ KAÇAMAZ", "type": "custom", "price": 550, "category": "Özel", "imageUrl": "/objects/uploads/45ed40b7-74d1-47f9-a79b-262c4674060c"}]	f	2026-03-21 08:18:24.664274
7	KAÇMAZ KAMPANYA GEL AL AYRAN BEDAVA	[{"id": 16, "type": "menu", "campaignPrice": 110}]	f	2026-03-21 09:38:04.129531
8	KAÇMAZ KAMPANYA GEL AL AYRAN BEDAVA	[{"name": "penne makarna", "type": "custom", "price": 140, "category": "Özel"}]	f	2026-03-21 12:31:19.773473
1	pazar kampanyası	[16]	f	2026-03-21 07:44:11.344292
\.


--
-- Data for Name: cash_collection_codes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cash_collection_codes (id, courier_id, code, amount, payment_type, note, expires_at, used_at, created_at) FROM stdin;
1	2	259870	470	card	\N	2026-03-24 17:52:32.47	2026-03-24 17:42:51.003	2026-03-24 17:42:32.471068
2	2	315028	460	card	\N	2026-03-24 19:34:14.02	2026-03-24 19:24:27.602	2026-03-24 19:24:14.022876
3	2	692588	550	cash	\N	2026-03-24 20:36:02.618	2026-03-24 20:26:58.189	2026-03-24 20:26:02.619391
4	2	984384	930	card	\N	2026-03-24 20:37:49.177	2026-03-24 20:28:04.06	2026-03-24 20:27:49.177467
\.


--
-- Data for Name: cash_collections; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cash_collections (id, courier_id, amount, note, collected_at, payment_type) FROM stdin;
1	3	850	alındı	2026-03-21 11:08:56.111262	cash
2	2	1000	ödendi	2026-03-21 11:17:31.331786	card
3	3	250	alındı	2026-03-21 11:18:07.356944	card
4	3	950	ödendi	2026-03-21 11:18:58.97353	card
5	2	120	alındı	2026-03-21 11:22:24.479301	cash
6	2	850	alındı	2026-03-21 11:22:55.105862	card
7	2	435	alındı	2026-03-21 11:38:46.791812	cash
8	3	450	\N	2026-03-21 12:49:27.067746	cash
9	3	940	\N	2026-03-21 12:50:16.106233	cash
10	3	320	\N	2026-03-21 13:10:55.707217	card
11	2	600	\N	2026-03-21 13:50:05.167467	cash
12	3	380	\N	2026-03-21 14:39:02.610871	cash
13	3	780	\N	2026-03-21 16:41:31.510781	card
14	3	380	\N	2026-03-21 19:00:16.342581	card
15	2	250	\N	2026-03-21 19:05:47.192528	card
16	2	400	\N	2026-03-21 19:24:17.65521	card
17	3	660	\N	2026-03-21 21:36:08.353099	cash
18	3	760	\N	2026-03-21 22:41:46.251544	card
19	3	610	\N	2026-03-21 23:25:07.752843	cash
20	2	710	\N	2026-03-22 00:37:17.5879	cash
21	3	760	\N	2026-03-22 02:03:09.720873	card
22	2	660	\N	2026-03-22 02:03:32.312138	card
23	3	700	\N	2026-03-22 08:38:05.509799	card
24	2	710	\N	2026-03-22 08:40:02.468971	cash
25	3	380	\N	2026-03-22 11:11:33.955054	cash
26	2	470	\N	2026-03-24 17:41:38.308344	cash
27	2	470	Kod ile ödeme: 259870	2026-03-24 17:42:51.007781	card
28	2	460	Kod ile ödeme: 315028	2026-03-24 19:24:27.606576	card
29	2	550	Kod ile ödeme: 692588	2026-03-24 20:26:58.192684	cash
30	2	930	Kod ile ödeme: 984384	2026-03-24 20:28:04.06374	card
\.


--
-- Data for Name: courier_notification_reads; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.courier_notification_reads (id, notification_id, courier_id, read_at) FROM stdin;
1	2	3	2026-03-21 23:57:15.746532
2	2	2	2026-03-21 23:57:42.624368
3	3	2	2026-03-21 23:58:14.301046
4	4	2	2026-03-21 23:58:54.103863
5	5	2	2026-03-22 00:00:43.791606
6	6	3	2026-03-22 07:14:16.153681
7	6	2	2026-03-22 07:14:40.097929
8	7	2	2026-03-22 08:40:56.883914
\.


--
-- Data for Name: courier_notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.courier_notifications (id, restaurant_id, courier_id, message, sent_at) FROM stdin;
2	3	\N	BEYLER NERDESİNİZ?	2026-03-21 23:56:53.76278
3	3	2	ONUR SERİ OL BİRAZ	2026-03-21 23:58:11.097271
4	3	2	ONUR	2026-03-21 23:58:49.980297
5	3	2	hadii	2026-03-22 00:00:35.168933
6	3	\N	deneme	2026-03-22 07:14:01.178951
7	3	2	onur seri ol	2026-03-22 08:40:47.43641
\.


--
-- Data for Name: courier_ratings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.courier_ratings (id, courier_id, rating, order_id, created_at) FROM stdin;
1	3	5	43	2026-03-22 02:05:51.898952
2	2	5	44	2026-03-22 08:21:16.233558
\.


--
-- Data for Name: couriers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.couriers (id, first_name, last_name, phone, is_active, created_at) FROM stdin;
2	ONUR	KUM	05327203133	t	2026-03-21 03:12:56.751372
3	AHMET	ŞEN	05327203130	t	2026-03-21 04:33:17.273945
\.


--
-- Data for Name: menu_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.menu_items (id, restaurant_id, name, description, price, image_url, category, created_at, available, discount_price, campaign_label, cost) FROM stdin;
63	3	et dürüm		230	\N	Et	2026-03-24 17:08:22.951712	t	\N	\N	120
16	3	tavuk döner dürüm		120	\N	Tavuk	2026-03-20 23:40:52.427876	t	\N	\N	80
65	3	et dürüm menü		280	\N	Et	2026-03-24 21:02:17.73142	t	\N	\N	170
64	3	tavuk döner menü		200	\N	Tavuk	2026-03-24 21:01:27.886929	t	\N	\N	150
67	3	chessburger menü		270	\N	Hamburger	2026-03-24 21:03:53.813097	t	\N	\N	270
66	3	hamburger menü		250	\N	Hamburger	2026-03-24 21:02:44.80424	t	\N	\N	170
68	3	coca cola 330ml		50	\N	İçecekler	2026-03-24 21:04:37.628139	t	\N	\N	25
69	3	coca cola zero 330ml		50	\N	İçecekler	2026-03-24 21:05:07.212092	t	\N	\N	25
70	3	fanta 330ml		50	\N	İçecekler	2026-03-24 21:05:26.802863	t	\N	\N	25
71	3	sprite 330ml		50	\N	İçecekler	2026-03-24 21:05:44.853424	t	\N	\N	25
\.


--
-- Data for Name: order_messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_messages (id, order_id, sender, text, read_by_restaurant, read_by_customer, created_at) FROM stdin;
4	33	customer	siparişimi teslim aldım ama ürün eksik kola yok	t	t	2026-03-21 20:24:44.692451
6	33	customer	çok teşekkür ederim	t	t	2026-03-21 20:25:20.618531
7	33	restaurant	rica ederiz	t	t	2026-03-21 20:25:33.382422
5	33	restaurant	hemen gönderiyorum	t	t	2026-03-21 20:25:06.272657
2	34	customer	siparişim nezaman gelir acaba	t	t	2026-03-21 20:23:20.503783
10	29	restaurant	tabii	t	f	2026-03-21 20:44:29.035646
1	29	customer	Siparişime ketçap ekleyebilir misiniz?	t	t	2026-03-21 20:20:02.740332
8	32	restaurant	ürünleriniz geldimi	t	t	2026-03-21 20:26:37.838323
9	32	customer	evt	t	t	2026-03-21 20:26:56.981937
3	34	restaurant	30 dk	t	t	2026-03-21 20:23:43.697207
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (id, phone_number, restaurant_id, items, note, payment_method, total_price, status, created_at, delivery_address, rejection_reason, courier_id, daily_number, admin_updated, courier_rejection_reason, courier_rejected_at, pending_courier_rejection, messaging_closed, estimated_delivery_minutes, price_edited, auto_approved, accepted_at, departed_at, delivered_at, monthly_number, discount_percent) FROM stdin;
8	05327203133	3	[{"name": "Tavuk Döner Servis", "price": 200, "quantity": 3, "menuItemId": 14}]	\N	card	600	rejected	2026-03-21 01:34:10.166746	jddjdjdkkdk	TEST neden kaydediliyor mu	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
3	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 2, "menuItemId": 18}]	zile basmayın arayın	card	240	delivered	2026-03-21 01:08:12.000338	istiklal mah 4002 sk 2 aj b blk kat 4 no 10	\N	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
4	05327203133	3	[{"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}]	özel not yok	cash	320	delivered	2026-03-21 01:19:21.47264	deneme adresi	\N	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
5	05327203133	3	[{"name": "Tavuk döner dürüm", "price": 120, "quantity": 1, "menuItemId": 16}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}]	\N	card	350	rejected	2026-03-21 01:20:56.762759	adres yok	\N	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
9	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 3, "menuItemId": 15}]	\N	card	690	rejected	2026-03-21 01:43:48.948015	gültepe mah 675 sk no 10	restoranda ürün yok	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
6	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}]	not yok	card	320	delivered	2026-03-21 01:26:01.616668	deneme adresi	\N	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
10	05327203133	3	[{"name": "ET ZURNA MENÜ", "price": 250, "quantity": 2, "menuItemId": 28}]	\N	card	500	rejected	2026-03-21 02:04:23.262118	kghjkllljjjj	Kurye müsait değil	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
7	05327203133	3	[{"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	cash	150	delivered	2026-03-21 01:29:43.082653	ades kalmadı	\N	\N	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
17	05327203133	3	[{"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Tavuk döner dürüm", "price": 120, "quantity": 1, "menuItemId": 16}]	\N	card	550	delivered	2026-03-21 04:59:01.64415	deneme adresi 2	\N	3	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
14	05327203133	3	[{"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}]	mfkfkkf	card	430	delivered	2026-03-21 03:31:51.140054	kdkkfkddk	\N	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
11	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}]	\N	cash	120	delivered	2026-03-21 02:59:49.503478	deneme adresi	\N	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
13	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}]	\N	card	550	delivered	2026-03-21 03:24:48.946578	lvlvovpvlvp	\N	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
16	05327203133	3	[{"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}]	yok	card	330	delivered	2026-03-21 04:36:57.347245	adana seyhan	\N	3	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
12	05327203133	3	[{"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Tavuk döner dürüm", "price": 120, "quantity": 1, "menuItemId": 16}]	\N	card	550	delivered	2026-03-21 03:17:56.838176	adres dkkkfkf	\N	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
15	05327203133	3	[{"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}, {"name": "Tavuk döner dürüm", "price": 120, "quantity": 1, "menuItemId": 16}, {"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}]	not yok	card	390	rejected	2026-03-21 03:42:53.584688	yenibey mah 18031 sokak no 35 seyhan adana	Müşteri isteği ile iptal edildi	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
20	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}]	\N	card	120	rejected	2026-03-21 08:37:17.116329	m kemal paşa blv no:125/a	Kurye müsait değil	\N	19	t	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
18	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}]	\N	card	320	delivered	2026-03-21 05:06:45.886305	teslimat adresi burası	\N	2	\N	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
19	05327203133	3	[{"name": "ET İSKENDER", "price": 350, "quantity": 1, "menuItemId": 27}]	bol soslu olsun acılı olsun	cash	350	delivered	2026-03-21 06:13:54.438255	adana devlet hastanesi	\N	3	18	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
21	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}]	zile basma	card	320	delivered	2026-03-21 08:58:34.267403	adana merkez patlıyor herkez	\N	3	20	f	alooo	2026-03-21 09:03:16.497	f	f	\N	f	f	\N	\N	\N	\N	\N
22	05327203133	3	[{"name": "Tavuk döner dürüm", "price": 110, "quantity": 2, "menuItemId": 16}]	LKKKJLJK	card	220	rejected	2026-03-21 09:39:05.620547	JKJHKHKHKJHK	Müşteri isteği ile iptal edildi	3	21	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
23	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}]	hhhkjh	cash	500	delivered	2026-03-21 09:44:37.908255	jkjljkjljkjl	\N	3	22	t	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
24	05326725619	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}]	Ifgmk	cash	320	rejected	2026-03-21 10:30:04.284147	Ghkjlkh	müşteri siparişi kabul etmedi	\N	23	f	müşteri siparişi kabul etmedi	2026-03-21 10:45:13.696	f	f	\N	f	f	\N	\N	\N	\N	\N
28	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}, {"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}]	kdkdkd	cash	550	delivered	2026-03-21 13:47:34.258376	kdkdkkdkdkdk	\N	2	27	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
25	05327203133	3	[{"name": "coca cola 330ml", "price": 50, "quantity": 1, "menuItemId": 32}, {"name": "Ayran", "price": 35, "quantity": 1, "menuItemId": 19}, {"name": "ET İSKENDER", "price": 350, "quantity": 1, "menuItemId": 27}]	\N	cash	435	delivered	2026-03-21 11:27:09.117464	kdkkkfkdk	\N	2	24	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
40	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}, {"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}]	\N	cash	710	delivered	2026-03-22 00:29:10.14835	fdfdfdfdf	\N	2	6	t	\N	\N	f	f	30	f	t	\N	\N	\N	\N	\N
33	05327203133	3	[{"name": "ET TAVUK KARIŞIK SERVİS", "price": 400, "quantity": 1, "menuItemId": 57}]	\N	card	400	delivered	2026-03-21 19:21:01.946934	adana devlet hastanesi	\N	2	32	f	\N	\N	f	t	\N	f	f	\N	\N	\N	\N	\N
26	05327203133	3	[{"name": "KAÇMAZ KAÇAMAZ", "price": 550, "quantity": 2, "menuItemId": -1240}, {"name": "TAVUK DÖNER", "price": 110, "quantity": 1, "menuItemId": -939}, {"name": "Tavuk Döner Servis", "price": 180, "quantity": 1, "menuItemId": 14}]	\N	cash	1390	delivered	2026-03-21 12:46:37.521123	kgghkpjnnjk	\N	3	25	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
30	05327203133	3	[{"name": "ET İSKENDER", "price": 350, "quantity": 1, "menuItemId": 27}, {"name": "COCA COLA 330ML", "price": 50, "quantity": 1, "menuItemId": 19}]	kurye zile basmasın	card	400	delivered	2026-03-21 16:35:30.396263	gültepe mah 567 sokak no 115	\N	3	29	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
29	05326725619	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	card	380	delivered	2026-03-21 14:36:26.226695	Bklghjk	\N	3	28	f	\N	\N	f	t	\N	f	f	\N	\N	\N	\N	\N
27	05327203133	3	[{"name": "Çorba", "price": 120, "quantity": 1, "menuItemId": 18}, {"name": "Tavuk Döner Servis", "price": 200, "quantity": 1, "menuItemId": 14}]	\N	card	320	delivered	2026-03-21 13:07:53.151552	kmlhhjl	\N	3	26	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
32	05327203133	3	[{"name": "TAVUK DÖNER DÜRÜM", "price": 110, "quantity": 1, "menuItemId": 16}, {"name": "penne makarna", "price": 140, "quantity": 1, "menuItemId": -1298}]	\N	card	250	delivered	2026-03-21 19:01:56.095708	deneme adresi	\N	2	31	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
39	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	cash	380	rejected	2026-03-22 00:05:58.698441	hjlşşnn	yanlış sipariş	\N	5	f	yanlış sipariş	2026-03-22 00:07:03.121	f	f	30	f	f	\N	\N	\N	\N	\N
38	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 2, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	cash	610	delivered	2026-03-21 23:02:25.69847	kdkkdkd	\N	3	4	f	\N	\N	f	f	40	t	f	\N	\N	\N	\N	\N
31	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	card	380	delivered	2026-03-21 18:44:38.256471	tepe bağ mah 1345 sokak no 55	\N	3	30	f	\N	\N	f	f	\N	f	f	\N	\N	\N	\N	\N
37	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	card	380	delivered	2026-03-21 22:30:00.01877	jklşşşş	\N	3	3	f	\N	\N	f	f	40	t	f	\N	\N	\N	\N	\N
34	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	cash	380	delivered	2026-03-21 20:22:19.995663	yüreğir başkent hastanesi	\N	3	33	f	\N	\N	f	t	\N	f	f	\N	\N	\N	\N	\N
36	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	card	380	delivered	2026-03-21 21:40:57.795855	dkdkdkkdkdkd	\N	3	2	f	\N	\N	f	f	50	t	f	\N	\N	\N	\N	\N
35	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}, {"name": "COCA COLA 330ML", "price": 50, "quantity": 2, "menuItemId": 19}]	zile basma	cash	660	delivered	2026-03-21 21:28:31.824153	yeni bey mah 18031 sokak no 35	\N	3	34	f	\N	\N	f	f	50	t	f	\N	\N	\N	\N	\N
42	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	kekdkd	card	380	delivered	2026-03-22 00:56:27.407872	keleldlkdkd	\N	3	8	t	\N	\N	f	f	30	f	t	\N	\N	\N	\N	\N
41	05327203133	3	[{"name": "Et Servis", "price": 330, "quantity": 2, "menuItemId": 26}]	\N	card	660	delivered	2026-03-22 00:35:13.283258	dvsdvsdvdsvds	\N	2	7	t	\N	\N	f	f	30	f	t	\N	\N	\N	\N	\N
43	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	card	380	delivered	2026-03-22 02:00:25.187512	kdkdkkddk	\N	3	9	f	\N	\N	f	f	40	f	f	\N	\N	\N	\N	\N
47	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}, {"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}, {"name": "COCA COLA 330ML", "price": 50, "quantity": 1, "menuItemId": 19}, {"name": "COCA COLA ZERO 330ML", "price": 50, "quantity": 1, "menuItemId": 32}]	\N	cash	810	delivered	2026-03-22 11:59:34.810243	Deneme adrsi	\N	2	13	t	\N	\N	f	f	30	f	t	\N	\N	\N	\N	\N
46	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}]	\N	cash	380	delivered	2026-03-22 11:07:30.799262	mavi bulvar ikram dondurma	\N	3	12	t	\N	\N	f	f	40	f	t	\N	\N	\N	\N	\N
51	05339876543	3	[{"name": "Tavuk Döner Dürüm", "price": 120, "quantity": 2, "menuItemId": 16}, {"name": "et dürüm", "price": 110, "quantity": 1, "menuItemId": 63}]		cash	350	delivered	2026-03-24 17:35:38.897507	Cumhuriyet Mah. Çınar Cad. No:12, Sarıçam/Adana	\N	2	3	f	\N	\N	f	f	\N	f	f	2026-03-24 17:35:50.164	2026-03-24 17:39:37.307	2026-03-24 17:40:17.493	100002	\N
50	05551234567	3	[{"name": "et dürüm", "price": 230, "quantity": 1, "menuItemId": 63}, {"name": "Tavuk Döner Dürüm", "price": 120, "quantity": 2, "menuItemId": 16}]	Kapı zili çalışmıyor lütfen arayın	card	470	delivered	2026-03-24 17:32:26.928936	Atatürk Mah. Test Sok. No:5 D:3, Sarıçam/Adana	\N	2	2	f	\N	\N	f	f	\N	f	f	2026-03-24 17:32:44.997	2026-03-24 17:39:44.976	2026-03-24 17:40:25.681	100001	10
45	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}, {"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}]	\N	card	710	delivered	2026-03-22 08:27:17.562265	atakent mh kulak kent st	\N	3	11	t	\N	\N	f	f	40	f	t	\N	\N	\N	\N	\N
44	05327203133	3	[{"name": "Et Döner Dürüm", "price": 230, "quantity": 1, "menuItemId": 15}, {"name": "Köfte Ekmek", "price": 150, "quantity": 1, "menuItemId": 17}, {"name": "Et Servis", "price": 330, "quantity": 1, "menuItemId": 26}]	et sossuz	cash	710	delivered	2026-03-22 08:05:37.043413	lkfkşslfkfkfkfff	\N	2	10	t	\N	\N	f	f	40	f	t	\N	\N	\N	\N	\N
48	05327203133	3	[{"name": "Tavuk Döner Dürüm", "price": 120, "quantity": 2, "menuItemId": 16}]	\N	cash	240	delivered	2026-03-22 14:13:35.862955	Test Cad. No:5 Saricam	\N	\N	14	f	\N	\N	f	f	\N	f	f	2026-03-22 14:13:36.978	2026-03-22 14:13:48.869	2026-03-22 14:13:50.956	\N	\N
52	05421112233	3	[{"name": "et dürüm", "price": 230, "quantity": 2, "menuItemId": 63}]	Acı olmadan gelsin	card	460	delivered	2026-03-24 19:19:02.410709	Yeni Mah. Lale Sok. No:8, Sarıçam/Adana	\N	2	4	f	\N	\N	f	f	\N	f	f	2026-03-24 19:19:28.735	2026-03-24 19:22:27.826	2026-03-24 19:22:51.899	100003	20
49	05327203133	3	[{"name": "Tavuk Döner Dürüm", "price": 120, "quantity": 1, "menuItemId": 16}]	\N	cash	120	delivered	2026-03-24 07:51:07.011402		\N	2	\N	f	\N	\N	f	f	\N	f	f	2026-03-24 09:18:35.435	2026-03-24 09:54:08.239	2026-03-24 12:56:33.39	\N	\N
\.


--
-- Data for Name: personnel; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.personnel (id, restaurant_id, name, surname, daily_wage, off_days, created_at) FROM stdin;
4	3	hüseyin	usta	2000	[]	2026-03-21 15:56:14.958908
5	3	garson	garson	1000	[]	2026-03-21 15:56:51.433726
6	3	mutfakcı	mutfakcı	1100	[]	2026-03-21 15:57:09.320941
7	3	kurye	kurye	1500	[]	2026-03-21 15:57:37.236855
3	3	murat	şen	2500	[]	2026-03-21 15:55:24.647342
\.


--
-- Data for Name: phone_verifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.phone_verifications (id, phone, code, expires_at, verified, created_at) FROM stdin;
1	05551234567	345655	2026-03-24 11:24:19.602	t	2026-03-24 11:19:19.60333
2	05339998877	585634	2026-03-24 11:24:47.333	f	2026-03-24 11:19:47.333564
3	05327203133	504734	2026-03-24 11:44:31.178	f	2026-03-24 11:39:31.179241
\.


--
-- Data for Name: push_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.push_tokens (id, token, created_at) FROM stdin;
\.


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ratings (id, rating, order_id, created_at) FROM stdin;
1	5	37	2026-03-21 23:09:00.814072
2	5	43	2026-03-22 02:05:50.819341
3	5	44	2026-03-22 08:21:14.261339
\.


--
-- Data for Name: restaurants; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.restaurants (id, name, description, image_url, rating, delivery_time, min_order, category, created_at, is_open, closed_until, collection_pin, cost_table_pin, scheduler_override, marquee_text, busy_until, auto_approve, messaging_enabled) FROM stdin;
3	ÇD Döner	Günlük taze döner ve Türk mutfağı lezzetleri	\N	4.9	30-45 dk	120	Türk Mutfağı	2026-03-20 23:40:52.417592	t	\N	0102	01020	t	🔥 Bugün özel indirimler var — kaçırmayın!	\N	f	f
\.


--
-- Data for Name: social_links; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.social_links (id, platform, url, label, sort_order, is_active, created_at) FROM stdin;
3	youtube	https://www.youtube.com/@çddönermerkez	cd döner	1	f	2026-03-21 08:36:02.703199
2	instagram	https://www.instagram.com/cddonermerkez/	sarıçam çd	0	f	2026-03-21 08:33:54.49161
\.


--
-- Data for Name: working_hours; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.working_hours (id, day_of_week, is_open, open_time, close_time) FROM stdin;
7	6	t	10:00	21:00
5	4	t	10:00	21:00
4	3	t	10:00	21:00
3	2	t	10:00	21:00
2	1	t	10:00	21:00
1	0	t	10:00	21:00
6	5	t	10:00	21:00
\.


--
-- Name: admin_users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.admin_users_id_seq', 2, true);


--
-- Name: campaigns_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.campaigns_id_seq', 8, true);


--
-- Name: cash_collection_codes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cash_collection_codes_id_seq', 4, true);


--
-- Name: cash_collections_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cash_collections_id_seq', 30, true);


--
-- Name: courier_notification_reads_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.courier_notification_reads_id_seq', 8, true);


--
-- Name: courier_notifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.courier_notifications_id_seq', 7, true);


--
-- Name: courier_ratings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.courier_ratings_id_seq', 2, true);


--
-- Name: couriers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.couriers_id_seq', 3, true);


--
-- Name: menu_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.menu_items_id_seq', 71, true);


--
-- Name: order_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_messages_id_seq', 10, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 52, true);


--
-- Name: personnel_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.personnel_id_seq', 7, true);


--
-- Name: phone_verifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.phone_verifications_id_seq', 3, true);


--
-- Name: push_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.push_tokens_id_seq', 1, false);


--
-- Name: ratings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ratings_id_seq', 3, true);


--
-- Name: restaurants_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.restaurants_id_seq', 4, true);


--
-- Name: social_links_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.social_links_id_seq', 3, true);


--
-- Name: working_hours_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.working_hours_id_seq', 7, true);


--
-- Name: admin_users admin_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_pkey PRIMARY KEY (id);


--
-- Name: admin_users admin_users_username_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_username_unique UNIQUE (username);


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: cash_collection_codes cash_collection_codes_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collection_codes
    ADD CONSTRAINT cash_collection_codes_code_unique UNIQUE (code);


--
-- Name: cash_collection_codes cash_collection_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collection_codes
    ADD CONSTRAINT cash_collection_codes_pkey PRIMARY KEY (id);


--
-- Name: cash_collections cash_collections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collections
    ADD CONSTRAINT cash_collections_pkey PRIMARY KEY (id);


--
-- Name: courier_notification_reads courier_notification_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notification_reads
    ADD CONSTRAINT courier_notification_reads_pkey PRIMARY KEY (id);


--
-- Name: courier_notifications courier_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notifications
    ADD CONSTRAINT courier_notifications_pkey PRIMARY KEY (id);


--
-- Name: courier_ratings courier_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_ratings
    ADD CONSTRAINT courier_ratings_pkey PRIMARY KEY (id);


--
-- Name: couriers couriers_phone_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couriers
    ADD CONSTRAINT couriers_phone_unique UNIQUE (phone);


--
-- Name: couriers couriers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couriers
    ADD CONSTRAINT couriers_pkey PRIMARY KEY (id);


--
-- Name: menu_items menu_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_items
    ADD CONSTRAINT menu_items_pkey PRIMARY KEY (id);


--
-- Name: order_messages order_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_messages
    ADD CONSTRAINT order_messages_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: personnel personnel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personnel
    ADD CONSTRAINT personnel_pkey PRIMARY KEY (id);


--
-- Name: phone_verifications phone_verifications_phone_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.phone_verifications
    ADD CONSTRAINT phone_verifications_phone_unique UNIQUE (phone);


--
-- Name: phone_verifications phone_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.phone_verifications
    ADD CONSTRAINT phone_verifications_pkey PRIMARY KEY (id);


--
-- Name: push_tokens push_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_pkey PRIMARY KEY (id);


--
-- Name: push_tokens push_tokens_token_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_token_unique UNIQUE (token);


--
-- Name: ratings ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_pkey PRIMARY KEY (id);


--
-- Name: restaurants restaurants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restaurants
    ADD CONSTRAINT restaurants_pkey PRIMARY KEY (id);


--
-- Name: social_links social_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_links
    ADD CONSTRAINT social_links_pkey PRIMARY KEY (id);


--
-- Name: working_hours working_hours_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_hours
    ADD CONSTRAINT working_hours_pkey PRIMARY KEY (id);


--
-- Name: cash_collection_codes cash_collection_codes_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collection_codes
    ADD CONSTRAINT cash_collection_codes_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: cash_collections cash_collections_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_collections
    ADD CONSTRAINT cash_collections_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: courier_notification_reads courier_notification_reads_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notification_reads
    ADD CONSTRAINT courier_notification_reads_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: courier_notification_reads courier_notification_reads_notification_id_courier_notification; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notification_reads
    ADD CONSTRAINT courier_notification_reads_notification_id_courier_notification FOREIGN KEY (notification_id) REFERENCES public.courier_notifications(id);


--
-- Name: courier_notifications courier_notifications_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notifications
    ADD CONSTRAINT courier_notifications_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: courier_notifications courier_notifications_restaurant_id_restaurants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_notifications
    ADD CONSTRAINT courier_notifications_restaurant_id_restaurants_id_fk FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id);


--
-- Name: courier_ratings courier_ratings_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_ratings
    ADD CONSTRAINT courier_ratings_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: courier_ratings courier_ratings_order_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courier_ratings
    ADD CONSTRAINT courier_ratings_order_id_orders_id_fk FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: menu_items menu_items_restaurant_id_restaurants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_items
    ADD CONSTRAINT menu_items_restaurant_id_restaurants_id_fk FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id);


--
-- Name: order_messages order_messages_order_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_messages
    ADD CONSTRAINT order_messages_order_id_orders_id_fk FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: orders orders_courier_id_couriers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_courier_id_couriers_id_fk FOREIGN KEY (courier_id) REFERENCES public.couriers(id);


--
-- Name: orders orders_restaurant_id_restaurants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_restaurant_id_restaurants_id_fk FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id);


--
-- Name: personnel personnel_restaurant_id_restaurants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personnel
    ADD CONSTRAINT personnel_restaurant_id_restaurants_id_fk FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id);


--
-- Name: ratings ratings_order_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_order_id_orders_id_fk FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- PostgreSQL database dump complete
--

\unrestrict woKPsBM5n7AvrhtlGSMtvmyB722aUMA9pV8PoOGO5jdANd4oc8IwNRuKH4AeCOQ

