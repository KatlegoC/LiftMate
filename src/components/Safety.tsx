import React, { KeyboardEvent, ReactNode, useState } from 'react';
import { motion } from 'motion/react';
import { CreditCard, HeartHandshake, BadgeCheck, LifeBuoy, UserCheck } from 'lucide-react';
import { BOOK_WHATSAPP_URL } from '../lib/whatsapp';

type Story = {
  name: string;
  description: string;
  statement: string;
  detail: string;
  icon: ReactNode;
  background: string;
};

const stories: Story[] = [
  {
    name: 'ID-checked drivers',
    description: 'Every driver is verified before their first trip.',
    statement: 'Drivers check their ID and licence with a selfie, and register the car they drive, before they can post a trip.',
    detail: 'Verified on WhatsApp',
    icon: <BadgeCheck />,
    background:
      'linear-gradient(rgb(62, 207, 142) 0%, rgb(36, 180, 120) 25%, rgb(20, 150, 98) 50%, rgb(14, 126, 78) 75%, rgb(8, 98, 60) 100%)',
  },
  {
    name: 'Payment held until pickup',
    description: 'Card payments through Paystack.',
    statement: 'You pay by card through Paystack. The driver is paid only after you check in at pickup.',
    detail: 'Secured by Paystack',
    icon: <CreditCard />,
    background: 'rgb(12, 24, 18)',
  },
  {
    name: 'Riders are verified too',
    description: 'Everyone in the car is known.',
    statement: 'Riders add their name and confirm their ID before booking, so drivers know who they are picking up.',
    detail: 'Checked before booking',
    icon: <UserCheck />,
    background: 'rgb(0, 44, 36)',
  },
  {
    name: 'Emergency contact',
    description: 'Someone you trust is always on file.',
    statement: 'Every rider adds an emergency contact. If something goes wrong on a trip, help is one message away.',
    detail: 'Reply EMERGENCY at any time',
    icon: <LifeBuoy />,
    background: 'rgb(0, 0, 0)',
  },
  {
    name: 'Fair fuel share',
    description: 'Drivers share costs, not run a taxi.',
    statement: 'Drivers set a fuel share per seat for a trip they are already taking. No surge pricing, no meter.',
    detail: 'Price shown before you book',
    icon: <HeartHandshake />,
    background: 'linear-gradient(to left bottom, rgb(16, 120, 96) 0%, rgb(6, 64, 58) 100%)',
  },
];

const spring = { type: 'spring' as const, duration: 0.4, bounce: 0 };

function StoryContent({ story, expanded, desktop }: { story: Story; expanded: boolean; desktop?: boolean }) {
  const content = (
    <>
      <div className="flex flex-col gap-1">
        <p className="m-0 text-sm font-medium leading-5">{story.name}</p>
        <p className="m-0 text-pretty text-xs leading-4 text-white/60 lg:leading-[19.5px]">{story.description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3 lg:gap-4">
        <p className="m-0 text-pretty font-heading text-lg font-book leading-[24.75px] lg:text-balance lg:text-[22px] lg:leading-[30.25px]">
          {story.statement}
        </p>
        <p className="m-0 mb-2 text-xs leading-4 text-white/65 lg:mb-4">{story.detail}</p>
      </div>
    </>
  );

  if (!desktop) return <div className="flex w-full flex-col gap-3 text-white">{content}</div>;

  return (
    <motion.div
      layout
      initial={false}
      animate={{ opacity: expanded ? 1 : 0, filter: expanded ? 'blur(0px)' : 'blur(2px)' }}
      transition={{ duration: 0.42, ease: [0.165, 0.84, 0.44, 1], delay: expanded ? 0.2 : 0 }}
      className="flex w-[560px] flex-1 flex-col gap-1.5 text-white"
      aria-hidden={!expanded}
    >
      {content}
    </motion.div>
  );
}

export const Safety: React.FC = () => {
  const [active, setActive] = useState(0);

  const keyboard = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActive(index);
    }
  };

  return (
    <section id="safety" aria-label="Safety" className="flex scroll-mt-16 flex-col gap-16 py-24">
      <div className="lm-container flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <h3 className="lm-section-title m-0">
          How we keep
          <br />
          <strong>every trip safe</strong>
        </h3>
        <a href={BOOK_WHATSAPP_URL} className="text-sm leading-5 text-subtle underline hover:text-ink">
          Ask us about safety
        </a>
      </div>

      <div className="lm-container">
        <div
          className="hidden min-h-[480px] gap-2 lg:grid"
          style={{ gridTemplateColumns: stories.map((_, index) => (index === active ? '1fr' : '76px')).join(' ') }}
        >
          {stories.map((story, index) => (
            <motion.div
              layout
              transition={spring}
              key={story.name}
              role="button"
              tabIndex={0}
              aria-label={story.name}
              aria-expanded={active === index}
              onClick={() => setActive(index)}
              onKeyDown={(event) => keyboard(event, index)}
              className="flex min-w-0 cursor-pointer flex-col items-start gap-8 overflow-hidden text-left shadow-[inset_0_0_0_1px_#ffffff1f]"
              style={{ background: story.background, borderRadius: 8, padding: active === index ? 32 : '32px 22px' }}
            >
              <motion.span layout transition={spring} className="flex h-8 w-8 shrink-0 items-center justify-center text-white [&_svg]:h-7 [&_svg]:w-7">
                {story.icon}
              </motion.span>
              <StoryContent story={story} expanded={active === index} desktop />
            </motion.div>
          ))}
        </div>

        <div className="flex flex-col gap-2 lg:hidden">
          {stories.map((story, index) => (
            <div
              key={story.name}
              role="button"
              tabIndex={0}
              aria-label={story.name}
              aria-expanded={active === index}
              onClick={() => setActive(index)}
              onKeyDown={(event) => keyboard(event, index)}
              className="flex cursor-pointer flex-col items-start gap-4 overflow-hidden rounded-lg p-5 text-left"
              style={{ background: story.background }}
            >
              <span className="flex items-center gap-3 text-white [&_svg]:h-6 [&_svg]:w-6">
                {story.icon}
                {active !== index && <span className="text-sm font-medium">{story.name}</span>}
              </span>
              {active === index && <StoryContent story={story} expanded />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Safety;
