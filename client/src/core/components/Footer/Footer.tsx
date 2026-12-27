import { Link } from 'react-router'
import packageJson from '@/../package.json'
import { labelByEnvironment } from '@/core/components/EnvironmentBanner/EnvironmentBanner'
import { GLOBAL_CONFIG } from '@/core/config/global'
import classes from './Footer.module.css'

const DOCS_URL = 'https://docs.thesis.aet.cit.tum.de'
const RELEASES_URL = 'https://github.com/ls1intum/thesis-management/releases'

const Footer = () => {
  const environment = GLOBAL_CONFIG.environment
  const externalLinks = [...GLOBAL_CONFIG.footer_links, { label: 'Docs', url: DOCS_URL }]

  return (
    <div className={classes.footer}>
      <div className={classes.links}>
        <a href={GLOBAL_CONFIG.chair_url} target='_blank' rel='noopener noreferrer'>
          {GLOBAL_CONFIG.chair_name}
        </a>
        <a href={RELEASES_URL} target='_blank' rel='noopener noreferrer'>
          v{packageJson.version}
          {environment && environment !== 'production'
            ? ` · ${labelByEnvironment[environment]}`
            : ''}
        </a>
      </div>
      <div className={classes.links}>
        {externalLinks.map(({ label, url }) => (
          <a key={`${label}-${url}`} href={url} target='_blank' rel='noopener noreferrer'>
            {label}
          </a>
        ))}
        <Link to='/about'>About</Link>
        <Link to='/imprint'>Imprint</Link>
        <Link to='/privacy'>Privacy</Link>
      </div>
    </div>
  )
}

export default Footer
