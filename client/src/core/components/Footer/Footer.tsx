import type { MantineSize } from '@mantine/core'
import { Anchor, Container, Flex } from '@mantine/core'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { Link } from 'react-router'
import packageJson from '@/../package.json'
import { labelByEnvironment } from '@/core/components/EnvironmentBanner/EnvironmentBanner'

const DOCS_URL = 'https://docs.thesis.aet.cit.tum.de'

const links = [
  { link: '/about', label: 'About', visible: true },
  { link: '/imprint', label: 'Imprint', visible: true },
  { link: '/privacy', label: 'Privacy', visible: true },
]

interface IFooterProps {
  size?: number | MantineSize | (string & {}) | undefined
}

const Footer = (props: IFooterProps) => {
  const { size } = props

  const version = packageJson.version

  return (
    <Container fluid={!size} size={size} h='100%'>
      <Flex
        justify='space-between'
        align='center'
        h='100%'
        gap={{ base: 'xs', xs: 'md' }}
        direction={{ base: 'column', sm: 'row' }}
        py={'xs'}
      >
        <Flex
          gap={{ base: 'xs', xs: 'sm' }}
          direction={{ base: 'column', xs: 'row' }}
          justify='center'
          align='center'
        >
          <Anchor href={GLOBAL_CONFIG.chair_url} target='_blank' c='dimmed'>
            {GLOBAL_CONFIG.chair_name}
          </Anchor>
          <Anchor
            href={`https://github.com/ls1intum/thesis-management/releases`}
            target='_blank'
            c='dimmed'
          >
            v{version}
            {GLOBAL_CONFIG.environment && GLOBAL_CONFIG.environment !== 'production'
              ? ` · ${labelByEnvironment[GLOBAL_CONFIG.environment]}`
              : ''}
          </Anchor>
        </Flex>
        <Flex
          gap={{ base: 'xs', xs: 'sm' }}
          direction={{ base: 'column', xs: 'row' }}
          justify='center'
          align='center'
        >
          {GLOBAL_CONFIG.footer_links.map((link) => (
            <Anchor
              key={`${link.label}-${link.url}`}
              href={link.url}
              target='_blank'
              rel='noopener noreferrer'
              c='dimmed'
            >
              {link.label}
            </Anchor>
          ))}
          <Anchor href={DOCS_URL} target='_blank' c='dimmed'>
            Docs
          </Anchor>
          {links
            .filter((link) => link.visible)
            .map((link) => (
              <Anchor key={link.label} component={Link} c='dimmed' to={link.link}>
                {link.label}
              </Anchor>
            ))}
        </Flex>
      </Flex>
    </Container>
  )
}

export default Footer
