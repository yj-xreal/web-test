import { Fragment, type ReactNode } from 'react';

export const renderMessageLines = (value: string): ReactNode =>
  value.split('\n').map((line, index, lines) => (
    <Fragment key={`${line}-${index}`}>
      {line}
      {index < lines.length - 1 && <br />}
    </Fragment>
  ));
