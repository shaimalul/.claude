const { describe, test } = require('node:test');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const tsx = (code, extra = {}) => ({ code, filename: '/app/src/components/User.tsx', ...extra });
const component = (body, extra) => tsx(`export function User() {\n${body}\n}`, extra);

tester.run('no-setter-prop', rules['no-setter-prop'], {
  valid: [
    component('const [open, setOpen] = useState(false);\nconst handleClose = () => setOpen(false);\nreturn <Modal open={open} onClose={handleClose} />;'),
    component('const [anchor, setAnchor] = useState(null);\nreturn <Menu ref={setAnchor} />;'),
    component('const [name, setName] = useState("");\nreturn <input onChange={event => setName(event.target.value)} />;'),
    component('const [state, dispatch] = useReducer(reducer, initial);\nreturn <Form onAction={dispatch} />;'),
    component('const [tab, setTab] = useState(0);\nreturn <Tabs value={tab} onChange={setTab} />;'),
    component('return <AceEditor setOptions={{ useWorker: false }} />;'),
    tsx("import { Grid } from '@org/grid';\nexport function User() { return <Grid setPage={handlePage} />; }"),
  ],
  invalid: [
    component('const [item, setSelectedItem] = useState(null);\nreturn <List setSelectedItem={setSelectedItem} />;', { errors: [{ messageId: 'setter' }] }),
    component('const [item, setItem] = useState(null);\nreturn <List selectItem={setItem} />;', { errors: [{ messageId: 'setter' }] }),
    component('return <List handleSelect={select} />;', { errors: [{ messageId: 'name' }] }),
  ],
});

tester.run('handler-naming', rules['handler-naming'], {
  valid: [
    component('const handleClick = () => save();\nreturn <Button onClick={handleClick} />;'),
    component('function handleSubmit() { save(); }\nreturn <form onSubmit={handleSubmit} />;'),
    component('const { toggle } = useToggle();\nreturn <Button onClick={toggle} />;'),
    tsx('export function User({ onSave }) { return <Button onClick={onSave} />; }'),
    component('const renderRow = row => <Row row={row} />;\nreturn <Table renderRow={renderRow} />;'),
  ],
  invalid: [
    component('const save = () => api.save();\nreturn <Button onClick={save} />;', { errors: [{ messageId: 'handler', data: { name: 'save', suggested: 'handleSave' } }] }),
    component('function clicked() { go(); }\nreturn <div onClick={clicked} />;', { errors: 1 }),
  ],
});

tester.run('no-nested-component', rules['no-nested-component'], {
  valid: [
    tsx('const Row = () => <tr />;\nexport function Table() { return <Row />; }'),
    component('const renderRow = row => <tr>{row}</tr>;\nreturn <Table renderRow={renderRow} />;'),
    component('return <List renderItem={item => <Item item={item} />} />;'),
  ],
  invalid: [
    component('const Row = () => <tr />;\nreturn <Row />;', { errors: [{ messageId: 'nested', data: { name: 'Row', parent: 'User' } }] }),
    component('function Header() { return <h1 />; }\nreturn <Header />;', { errors: 1 }),
  ],
});

tester.run('no-index-key', rules['no-index-key'], {
  valid: [
    component('return items.map(item => <Item key={item.id} />);'),
    component('return items.map((item, index) => <Item key={item.id} position={index} />);'),
    component('return Array.from({ length: 3 }, (_, index) => <Skeleton key={index} />);'),
  ],
  invalid: [
    component('return items.map((item, index) => <Item key={index} name={item.name} />);', { errors: [{ messageId: 'index' }] }),
    component('return items.map((item, i) => <Item key={`row-${i}`} item={item} />);', { errors: 1 }),
    component('return Array.from(items, (item, i) => <li key={String(i)}>{item}</li>);', { errors: 1 }),
  ],
});

tester.run('no-svg-fixed-id', rules['no-svg-fixed-id'], {
  valid: [
    component('const gradientId = useId();\nreturn <svg><linearGradient id={gradientId} /><path fill={`url(#${gradientId})`} /></svg>;'),
    component('return <section id="pricing" />;'),
  ],
  invalid: [
    component('return <svg><linearGradient id="paint0_linear" /><path fill="url(#paint0_linear)" /></svg>;', { errors: [{ messageId: 'fixed' }] }),
    component('return <svg><filter id={"filter0_d"} /><clipPath id="clip0" /></svg>;', { errors: 2 }),
  ],
});

tester.run('no-classname-ternary', rules['no-classname-ternary'], {
  valid: [
    component("return <div className={classNames('card', { selected: isSelected })} />;"),
    component("return <div className={isSelected ? 'card selected' : 'card'} />;"),
    component('return <div className={`${styles.card} ${styles.wide}`} />;'),
  ],
  invalid: [
    component("return <div className={`card ${isSelected ? 'selected' : ''}`} />;", { errors: [{ messageId: 'ternary' }] }),
    component("return <div className={`card ${isActive && 'active'}`} />;", { errors: 1 }),
  ],
});

tester.run('constants-outside-component', rules['constants-outside-component'], {
  valid: [
    tsx("const TRANSLATION_PATH = 'forms.inputFields';\nexport function User() { return <b>{TRANSLATION_PATH}</b>; }"),
    component('const total = items.length;\nreturn <b>{total}</b>;'),
    component("const columns = [{ key: 'name', title: t('name') }];\nreturn <Table columns={columns} />;"),
    component('let count = 0;\nreturn <b>{count}</b>;'),
    component("const classes = ['card'];\nif (isActive) classes.push('active');\nreturn <b className={classes.join(' ')} />;"),
  ],
  invalid: [
    component("const TRANSLATION_PATH = 'forms.inputFields';\nreturn <b>{TRANSLATION_PATH}</b>;", { errors: [{ messageId: 'inside', data: { name: 'TRANSLATION_PATH', component: 'User' } }] }),
    component('const pageSize = 20;\nreturn <Table pageSize={pageSize} />;', { errors: 1 }),
    component("const VARIANT = { PRIMARY: 'primary', SECONDARY: 'secondary' } as const;\nreturn <b />;", { errors: 1 }),
  ],
});

tester.run('props-type-naming', rules['props-type-naming'], {
  valid: [
    tsx('type UserCardProps = { name: string };\nexport function UserCard({ name }: UserCardProps) { return <b>{name}</b>; }'),
    tsx('export const UserCard: React.FC<UserCardProps> = ({ name }) => <b>{name}</b>;'),
    tsx('export const UserCard = ({ name }: { name: string }) => <b>{name}</b>;'),
    tsx('function Row({ row }: Props) { return <tr />; }\nexport function Table() { return <Row />; }'),
    tsx('type Props = { name: string };\nexport const UserCard: FC<Props> = ({ name }) => <b>{name}</b>;'),
    tsx("import type { CellProps } from './cell';\nexport const NameCell = ({ row }: CellProps) => <b>{row.name}</b>;"),
  ],
  invalid: [
    tsx('interface CardProps { name: string }\nexport function UserCard({ name }: CardProps) { return <b>{name}</b>; }', { errors: [{ messageId: 'name', data: { name: 'CardProps', suggested: 'UserCardProps' } }] }),
    tsx('export type CardProps = { name: string };\nexport const UserCard: FC<CardProps> = ({ name }) => <b>{name}</b>;', { errors: 1 }),
  ],
});

tester.run('no-unstable-context-value', rules['no-unstable-context-value'], {
  valid: [
    component('const value = useMemo(() => ({ user, onUserChange }), [user]);\nreturn <UserContext.Provider value={value}>{children}</UserContext.Provider>;'),
    component('return <ThemeContext.Provider value="dark">{children}</ThemeContext.Provider>;'),
  ],
  invalid: [
    component('return <UserContext.Provider value={{ user, onUserChange }}>{children}</UserContext.Provider>;', { errors: [{ messageId: 'unstable' }] }),
    component('const value = { user };\nreturn <UserContext.Provider value={value}>{children}</UserContext.Provider>;', { errors: 1 }),
    component('return <Ctx.Provider value={[state, setState]}>{children}</Ctx.Provider>;', { errors: 1 }),
  ],
});

const props = count => Array.from({ length: count }, (_, index) => `p${index}`).join(', ');
tester.run('max-component-props', rules['max-component-props'], {
  valid: [
    tsx(`export function Form({ ${props(9)} }) { return <form />; }`),
    tsx(`export function format({ ${props(12)} }) { return 1; }`),
  ],
  invalid: [
    tsx(`export function Form({ ${props(10)} }) { return <form />; }`, { errors: [{ messageId: 'many', data: { name: 'Form', count: '10' } }] }),
    tsx(`export const Form = ({ ${props(11)}, ...rest }) => <form />;`, { errors: 1 }),
  ],
});

tester.run('query-key-constants', rules['query-key-constants'], {
  valid: [
    tsx('const query = useQuery({ queryKey: [QUERY_KEYS.USERS, id], queryFn: getUsers });'),
    tsx('queryClient.invalidateQueries({ queryKey: [QueryKeys.USERS] });'),
    tsx("const query = useQuery({ queryKey: userKeys.detail(id), queryFn: getUser });"),
  ],
  invalid: [
    tsx("const query = useQuery({ queryKey: ['users', id], queryFn: getUsers });", { errors: [{ messageId: 'literal', data: { key: 'users' } }] }),
    tsx("const query = useQuery(['users'], getUsers);", { errors: 1 }),
    tsx("queryClient.invalidateQueries({ queryKey: ['users'] });", { errors: 1 }),
    tsx("queryClient.invalidateQueries(['users']);", { errors: 1 }),
  ],
});

tester.run('no-jsx-variable-return', rules['no-jsx-variable-return'], {
  valid: [
    component('return <div>Hello</div>;'),
    component('const content = <Body />;\nreturn isMobile ? <Sheet>{content}</Sheet> : content;'),
    component('const content = isOpen ? <Open /> : <Closed />;\nreturn content;'),
  ],
  invalid: [
    component('const greeting = <div>Hello</div>;\nreturn greeting;', { errors: [{ messageId: 'variable', data: { name: 'greeting' } }] }),
  ],
});

tester.run('query-enabled-guard', rules['query-enabled-guard'], {
  valid: [
    tsx("const id = params?.id ?? '';\nconst query = useQuery({ queryKey: [KEYS.ITEM, id], queryFn: () => getItem(id), enabled: !!id });"),
    tsx("const query = useQuery({ queryKey: [KEYS.ITEM, id], queryFn: () => getItem(id) });"),
    tsx("const id = params?.id ?? '';\nconst query = useQuery([KEYS.ITEM, id], () => getItem(id), { enabled: Boolean(id) });"),
  ],
  invalid: [
    tsx("const id = params?.id ?? '';\nconst query = useQuery({ queryKey: [KEYS.ITEM, id], queryFn: () => getItem(id) });", { errors: [{ messageId: 'guard', data: { name: 'id' } }] }),
    tsx("const id = router.params?.id;\nconst query = useQuery([KEYS.ITEM, id], () => getItem(id));", { errors: 1 }),
    tsx("const { data } = useQuery({ queryKey: [KEYS.ITEM, params?.id], queryFn: getItem });", { errors: 1 }),
  ],
});

tester.run('boolean-state-naming', rules['boolean-state-naming'], {
  valid: [
    component('const [isOpen, setIsOpen] = useState(false);\nreturn <b />;'),
    component('const [hasError, setHasError] = useState<boolean>(false);\nreturn <b />;'),
    component('const [count, setCount] = useState(0);\nreturn <b />;'),
    component('const [shouldShow, setShouldShow] = useState(true);\nreturn <b />;'),
  ],
  invalid: [
    component('const [open, setOpen] = useState(false);\nreturn <b />;', { errors: [{ messageId: 'name', data: { name: 'open', suggested: 'isOpen' } }] }),
    component('const [loading, setLoading] = useState<boolean>(true);\nreturn <b />;', { errors: 1 }),
  ],
});

tester.run('effect-needs-deps', rules['effect-needs-deps'], {
  valid: [
    component('useEffect(() => { track(page); }, [page]);\nreturn <b />;'),
    tsx('export const usePrevious = value => {\n  const ref = useRef(value);\n  useEffect(() => { ref.current = value; });\n  return ref.current;\n};'),
  ],
  invalid: [
    component('useEffect(() => { setCount(count + 1); });\nreturn <b />;', { errors: [{ messageId: 'deps' }] }),
    component('useLayoutEffect(() => { setWidth(measure()); });\nreturn <b />;', { errors: 1 }),
  ],
});

tester.run('no-stale-state-read', rules['no-stale-state-read'], {
  valid: [
    component('const [user, setUser] = useState(null);\nconst handleLoad = data => { setUser(data); log(data); };\nreturn <b onClick={handleLoad} />;'),
    component('const [count, setCount] = useState(0);\nconst handleClick = () => { log(count); setCount(count + 1); };\nreturn <b onClick={handleClick} />;'),
    component('const [page, setPage] = useState({ index: 0, size: 20 });\nconst handleNext = index => { setPage({ ...page, index }); load(index * page.size); };\nreturn <b onClick={handleNext} />;'),
    component('const [query, setQuery] = useState("");\nconst handleChange = value => { setQuery(value); if (value !== query) search(value); };\nreturn <b onClick={handleChange} />;'),
  ],
  invalid: [
    component('const [user, setUser] = useState(null);\nconst handleLoad = data => { setUser(data); log(user); };\nreturn <b onClick={handleLoad} />;', { errors: [{ messageId: 'stale', data: { name: 'user', setter: 'setUser' } }] }),
    component('const [items, setItems] = useState([]);\nconst handleAdd = item => {\n  setItems([...items, item]);\n  notify(items);\n};\nreturn <b onClick={handleAdd} />;', { errors: 1 }),
  ],
});

tester.run('no-duplicate-effect-deps', rules['no-duplicate-effect-deps'], {
  valid: [
    component('useEffect(() => { a(userId); }, [userId]);\nuseEffect(() => { b(teamId); }, [teamId]);\nreturn <b />;'),
    component('useEffect(() => { a(); }, []);\nuseEffect(() => { b(); }, []);\nreturn <b />;'),
  ],
  invalid: [
    component('useEffect(() => { fetchUser(userId); }, [userId]);\nuseEffect(() => { setLoginInfo(userId); }, [userId]);\nreturn <b />;', { errors: [{ messageId: 'duplicate', data: { deps: '[userId]' } }] }),
  ],
});

tester.run('no-reset-state-effect', rules['no-reset-state-effect'], {
  valid: [
    component('const [cache, setCache] = useState([]);\nuseEffect(() => { setCache(load(hackathon)); }, [hackathon]);\nreturn <b />;'),
    component('const [cache, setCache] = useState([]);\nuseEffect(() => { setCache([]); }, []);\nreturn <b />;'),
    component('const [cache, setCache] = useState([]);\nuseEffect(() => { if (!isOpen) setCache([]); }, [isOpen]);\nreturn <b />;'),
  ],
  invalid: [
    component('const [judges, setJudges] = useState([]);\nconst [panel, setPanel] = useState(null);\nuseEffect(() => {\n  setJudges([]);\n  setPanel(null);\n}, [hackathon]);\nreturn <b />;', { errors: [{ messageId: 'reset' }] }),
  ],
});

tester.run('layout-effect-for-measure', rules['layout-effect-for-measure'], {
  valid: [
    component('const [rect, setRect] = useState(null);\nuseLayoutEffect(() => { setRect(ref.current.getBoundingClientRect()); }, []);\nreturn <b />;'),
    component('useEffect(() => { log(ref.current.offsetWidth); }, []);\nreturn <b />;'),
    component('const [height, setHeight] = useState(0);\nuseEffect(() => {\n  const observer = new ResizeObserver(() => setHeight(ref.current.scrollHeight));\n  observer.observe(ref.current);\n  return () => observer.disconnect();\n}, []);\nreturn <b />;'),
  ],
  invalid: [
    component('const [pos, setPos] = useState(null);\nuseEffect(() => {\n  const rect = ref.current.getBoundingClientRect();\n  setPos({ x: rect.left });\n}, []);\nreturn <b />;', { errors: [{ messageId: 'layout' }] }),
    component('const [width, setWidth] = useState(0);\nuseEffect(() => { setWidth(ref.current.offsetWidth); }, []);\nreturn <b />;', { errors: 1 }),
  ],
});

tester.run('prefer-sync-external-store', rules['prefer-sync-external-store'], {
  valid: [
    component('const data = useSyncExternalStore(store.subscribe, store.getSnapshot);\nreturn <b />;'),
    component('const [messages, setMessages] = useState([]);\nuseEffect(() => socket.subscribe(message => setMessages(prev => [...prev, message])), []);\nreturn <b />;'),
  ],
  invalid: [
    component('const [data, setData] = useState(null);\nuseEffect(() => {\n  const unsubscribe = store.subscribe(() => setData(store.getSnapshot()));\n  return unsubscribe;\n}, []);\nreturn <b />;', { errors: [{ messageId: 'store', data: { store: 'store' } }] }),
  ],
});

tester.run('no-primitive-alias', rules['no-primitive-alias'], {
  valid: [
    tsx("type UserId = User['id'];"),
    tsx("type Status = 'idle' | 'loading';"),
    tsx("type UserId = string & { readonly brand: 'UserId' };"),
    tsx('type Handler = (id: string) => void;'),
  ],
  invalid: [
    tsx('type UserId = string;', { errors: [{ messageId: 'alias', data: { name: 'UserId', type: 'string' } }] }),
    tsx('export type Count = number;', { errors: 1 }),
  ],
});

tester.run('no-boolean-state-machine', rules['no-boolean-state-machine'], {
  valid: [
    component("const [state, setState] = useState<State>({ status: 'idle' });\nreturn <b />;"),
    component('const [isOpen, setIsOpen] = useState(false);\nconst [isLoading, setIsLoading] = useState(false);\nreturn <b />;'),
    component('const [first] = items;\nconst total = count;\nreturn <b>{first}{total}</b>;'),
  ],
  invalid: [
    component('const [isLoading, setIsLoading] = useState(false);\nconst [isError, setIsError] = useState(false);\nreturn <b />;', { errors: [{ messageId: 'machine', data: { names: 'isLoading, isError' } }] }),
    tsx('export const useSave = () => {\n  const [isSaving, setIsSaving] = useState(false);\n  const [hasFailed, setHasFailed] = useState(false);\n  const [isDone, setIsDone] = useState(false);\n  return { isSaving, hasFailed, isDone };\n};', { errors: 1 }),
  ],
});

tester.run('no-complex-jsx-prop', rules['no-complex-jsx-prop'], {
  valid: [
    component('const buttonText = isLoading ? t("generating") : t("generate");\nreturn <Button text={buttonText} disabled={isRunning || !canRun} />;'),
    component("return <Button text={isLoading ? 'Generating' : 'Generate'} />;"),
    component('return <Button onClick={() => (isOpen ? close() : open())} />;'),
    component("return <Input value={customUrl || custom?.name || ''} />;"),
  ],
  invalid: [
    component("return <Button text={isLoading ? t('generating') : t('generate')} />;", { errors: [{ messageId: 'complex', data: { name: 'text' } }] }),
    component('return <Button disabled={isRunning || !canRun || !hasExpected} />;', { errors: 1 }),
  ],
});

tester.run('no-hardcoded-options', rules['no-hardcoded-options'], {
  valid: [
    component('return <select>{SORT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;'),
    component('return <select><option value="">Choose</option>{OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;'),
  ],
  invalid: [
    component('return <select>\n<option value="date">Sort by Date</option>\n<option value="urgency">Sort by Urgency</option>\n</select>;', { errors: [{ messageId: 'hardcoded' }] }),
  ],
});
